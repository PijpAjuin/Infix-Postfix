const difficulty = document.getElementById("difficulty");
const difficultyDisplay = document.getElementById("difficultyDisplay");
const directionBtn = document.getElementById("directionBtn");
const newBtn = document.getElementById("newBtn");
const checkBtn = document.getElementById("checkBtn");
const showBtn = document.getElementById("showBtn");
const answerInput = document.getElementById("answer");

const expressionEl = document.getElementById("expression");
const modeLabel = document.getElementById("modeLabel");
const answerLabel = document.getElementById("answerLabel");
const feedback = document.getElementById("feedback");
const solution = document.getElementById("solution");

const scoreEl = document.getElementById("score");
const percentageEl = document.getElementById("percentage");

let direction = "infixToPostfix";
let currentTree = null;
let currentInfix = "";
let currentPostfix = "";

let correct = 0;
let total = 0;

const operators = ["+", "-", "*", "/"];

const difficultySettings = {
  simple: { minOps: 1, maxOps: 2 },
  medium: { minOps: 3, maxOps: 4 },
  hard: { minOps: 5, maxOps: 7 }
};

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomOperator() {
  return operators[randomInt(0, operators.length - 1)];
}

function randomNumber() {
  return randomInt(1, 20);
}

/*
  Een expressie wordt eerst als een boom gemaakt.
  Daardoor kunnen we automatisch zowel infix als postfix genereren.
*/
function createExpressionTree(operatorCount) {
  if (operatorCount === 0) {
    return {
      type: "number",
      value: randomNumber()
    };
  }

  const leftOps = randomInt(0, operatorCount - 1);
  const rightOps = operatorCount - 1 - leftOps;

  return {
    type: "operator",
    value: randomOperator(),
    left: createExpressionTree(leftOps),
    right: createExpressionTree(rightOps)
  };
}

function precedence(op) {
  if (op === "+" || op === "-") return 1;
  if (op === "*" || op === "/") return 2;
  return 99;
}

function infixFromTree(node, parentPrecedence = 0, isRightChild = false) {
  if (node.type === "number") {
    return String(node.value);
  }

  const ownPrecedence = precedence(node.value);

  let left = infixFromTree(node.left, ownPrecedence, false);
  let right = infixFromTree(node.right, ownPrecedence, true);

  // Haakjes wanneer de normale operatorprioriteit dat nodig maakt.
  if (
    node.left.type === "operator" &&
    precedence(node.left.value) < ownPrecedence
  ) {
    left = `(${left})`;
  }

  if (
    node.right.type === "operator" &&
    (
      precedence(node.right.value) < ownPrecedence ||
      (
        precedence(node.right.value) === ownPrecedence &&
        (node.value === "-" || node.value === "/")
      )
    )
  ) {
    right = `(${right})`;
  }

  let result = `${left} ${displayOperator(node.value)} ${right}`;

  if (ownPrecedence < parentPrecedence) {
    result = `(${result})`;
  }

  return result;
}

function displayOperator(op) {
  if (op === "*") return "×";
  if (op === "/") return "÷";
  return op;
}

function postfixFromTree(node) {
  if (node.type === "number") {
    return String(node.value);
  }

  return [
    postfixFromTree(node.left),
    postfixFromTree(node.right),
    displayOperator(node.value)
  ].join(" ");
}

function generateExercise() {
  const settings = difficultySettings[difficulty.value];
  const operatorCount = randomInt(settings.minOps, settings.maxOps);

  currentTree = createExpressionTree(operatorCount);
  currentInfix = infixFromTree(currentTree);
  currentPostfix = postfixFromTree(currentTree);

  clearFeedback();
  answerInput.value = "";
  answerInput.focus();

  if (direction === "infixToPostfix") {
    modeLabel.textContent = "Gegeven: INFIX";
    expressionEl.textContent = currentInfix;
    answerLabel.textContent = "Geef de postfix-notatie:";
    answerInput.placeholder = "Bijv. 2 3 5 × +";
  } else {
    modeLabel.textContent = "Gegeven: POSTFIX";
    expressionEl.textContent = currentPostfix;
    answerLabel.textContent = "Geef de infix-notatie:";
    answerInput.placeholder = "Bijv. 2 + 3 × 5";
  }
}

function normalizeOperator(text) {
  return text
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("x", "*")
    .replaceAll("X", "*")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizePostfix(text) {
  text = normalizeOperator(text);

  if (!text) return [];

  // Postfix is normaal spatiegescheiden.
  // Hierdoor kunnen getallen zoals 12 ook gewoon gebruikt worden.
  return text.split(" ");
}

function postfixToTree(text) {
  const tokens = tokenizePostfix(text);
  const stack = [];

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      stack.push({
        type: "number",
        value: Number(token)
      });
    } else if (operators.includes(token)) {
      if (stack.length < 2) {
        throw new Error("Ongeldige postfix-notatie.");
      }

      const right = stack.pop();
      const left = stack.pop();

      stack.push({
        type: "operator",
        value: token,
        left,
        right
      });
    } else {
      throw new Error(`Onbekend teken: ${token}`);
    }
  }

  if (stack.length !== 1) {
    throw new Error("Ongeldige postfix-notatie.");
  }

  return stack[0];
}

function tokenizeInfix(text) {
  text = normalizeOperator(text);

  const tokens = [];
  let i = 0;

  while (i < text.length) {
    const char = text[i];

    if (char === " ") {
      i++;
      continue;
    }

    if (/\d/.test(char)) {
      let number = "";

      while (i < text.length && /\d/.test(text[i])) {
        number += text[i];
        i++;
      }

      tokens.push(number);
      continue;
    }

    if ("+-*/()".includes(char)) {
      tokens.push(char);
      i++;
      continue;
    }

    throw new Error(`Onbekend teken: ${char}`);
  }

  return tokens;
}

/*
  Zet de door de student ingegeven infix om naar een boom.
  We gebruiken hiervoor de Shunting-yard techniek.
*/
function infixToTree(text) {
  const tokens = tokenizeInfix(text);
  const output = [];
  const opStack = [];

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      output.push(token);
    } else if (operators.includes(token)) {
      while (
        opStack.length &&
        operators.includes(opStack[opStack.length - 1]) &&
        precedence(opStack[opStack.length - 1]) >= precedence(token)
      ) {
        output.push(opStack.pop());
      }

      opStack.push(token);
    } else if (token === "(") {
      opStack.push(token);
    } else if (token === ")") {
      let foundOpening = false;

      while (opStack.length) {
        const top = opStack.pop();

        if (top === "(") {
          foundOpening = true;
          break;
        }

        output.push(top);
      }

      if (!foundOpening) {
        throw new Error("Haakjes kloppen niet.");
      }
    }
  }

  while (opStack.length) {
    const top = opStack.pop();

    if (top === "(" || top === ")") {
      throw new Error("Haakjes kloppen niet.");
    }

    output.push(top);
  }

  return postfixToTree(output.join(" "));
}

function treesEqual(a, b) {
  if (!a || !b || a.type !== b.type) return false;

  if (a.type === "number") {
    return a.value === b.value;
  }

  return (
    a.value === b.value &&
    treesEqual(a.left, b.left) &&
    treesEqual(a.right, b.right)
  );
}

function checkAnswer() {
  const userAnswer = answerInput.value.trim();

  if (!userAnswer) {
    showFeedback("Vul eerst een antwoord in.", "wrong");
    return;
  }

  let isCorrect = false;

  try {
    if (direction === "infixToPostfix") {
      // Postfix mag zowel met als zonder spaties worden ingegeven.
      // Bijvoorbeeld: "17 5 19 × /" en "17519×/" zijn allebei geldig.
      const expectedCompact = currentPostfix
        .replaceAll(" ", "")
        .replaceAll("×", "*")
        .replaceAll("÷", "/");

      const userCompact = userAnswer
        .replace(/\s+/g, "")
        .replaceAll("×", "*")
        .replaceAll("÷", "/")
        .replaceAll("x", "*")
        .replaceAll("X", "*");

      // Eerst controleren we de exacte compacte vorm.
      // Zo worden bijvoorbeeld 17 5 19 x / en 17519x/ allebei aanvaard.
      if (userCompact === expectedCompact) {
        isCorrect = true;
      } else {
        const userTree = infixToTree(userAnswer);
        isCorrect = treesEqual(userTree, currentTree);
      }
    } else {
      const userTree = postfixToTree(userAnswer);
      isCorrect = treesEqual(userTree, currentTree);
    }
  } catch (error) {
    isCorrect = false;
  }

  total++;

  if (isCorrect) {
    correct++;
    showFeedback("✓ Juist! Goed gedaan.", "correct");
    showSolution(false);
  } else {
    showFeedback("✗ Niet juist. Probeer opnieuw of bekijk het antwoord.", "wrong");
  }

  updateStats();
}

function showSolution(auto = true) {
  if (direction === "infixToPostfix") {
    solution.innerHTML = `
      <strong>Correct antwoord:</strong><br>
      ${currentPostfix}
    `;
  } else {
    solution.innerHTML = `
      <strong>Correct antwoord:</strong><br>
      ${currentInfix}
    `;
  }

  solution.classList.remove("hidden");
}

function showFeedback(message, type) {
  feedback.textContent = message;
  feedback.className = `feedback ${type}`;
}

function clearFeedback() {
  feedback.textContent = "";
  feedback.className = "feedback hidden";
  solution.textContent = "";
  solution.className = "solution hidden";
}

function updateStats() {
  scoreEl.textContent = `${correct} / ${total}`;
  const percentage = total === 0 ? 0 : Math.round((correct / total) * 100);
  percentageEl.textContent = `${percentage}%`;

  const names = {
    simple: "Simpel",
    medium: "Gemiddeld",
    hard: "Moeilijk"
  };

  difficultyDisplay.textContent = names[difficulty.value];
}

function switchDirection() {
  direction =
    direction === "infixToPostfix"
      ? "postfixToInfix"
      : "infixToPostfix";

  directionBtn.textContent =
    direction === "infixToPostfix"
      ? "Infix → Postfix"
      : "Postfix → Infix";

  generateExercise();
}

difficulty.addEventListener("change", () => {
  updateStats();
  generateExercise();
});

directionBtn.addEventListener("click", switchDirection);
newBtn.addEventListener("click", generateExercise);
checkBtn.addEventListener("click", checkAnswer);

showBtn.addEventListener("click", () => {
  showSolution();
});

answerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    checkAnswer();
  }
});

// Start
updateStats();
generateExercise();
