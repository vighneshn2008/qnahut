/** Makes an element: h('p', 'big', 'Hello'). Text stays text, never HTML. */
window.h = (tag, className = '', ...children) => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
};

/** Shows `text` in `element`, replaying its entrance when the text is new. */
window.say = (element, text, className = '') => {
  if (element.dataset.said === `${className}|${text}`) return;
  element.dataset.said = `${className}|${text}`;
  element.textContent = text;
  element.className = `${className} pop`;
  element.style.animation = 'none';
  element.getBoundingClientRect();
  element.style.animation = '';
};

/** Points for each step: 40, 30, 20… and never below zero. */
window.fallingPoints = (steps) =>
  Array.from({ length: steps }, (_, i) =>
    Math.max(0, window.qnahut.question.points - i * (window.qnahut.data.drop || 0)),
  );

window.button = (label, onClick, className = '') => {
  const element = window.h('button', className, label);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
};
