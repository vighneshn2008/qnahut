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

/** Gives `element` the shape of a picture, so that it shows all of it and nothing beside it. */
window.shapeLike = (element, url) => {
  const picture = new Image();
  picture.onload = () => {
    element.style.aspectRatio = picture.naturalWidth / picture.naturalHeight;
  };
  picture.src = url;
};

window.button = (label, onClick, className = '') => {
  const element = window.h('button', className, label);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
};

/** Places 0, 1, 2… mixed the same way on every screen, and never left in order. */
window.mixedOrder = (count) => {
  const seedText = window.qnahut.question.id || window.qnahut.question.text;
  let seed = [...seedText].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 2147483647, 7);
  const random = () => {
    seed = (seed * 48271 + 11) % 2147483647;
    return seed / 2147483647;
  };
  const mixed = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const other = Math.floor(random() * (i + 1));
    [mixed[i], mixed[other]] = [mixed[other], mixed[i]];
  }
  if (mixed.every((item, place) => item === place)) mixed.push(mixed.shift());
  return mixed;
};
