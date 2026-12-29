// Patches existing DOM to match an HTML string. Elements survive, so keyboard focus,
// open <details>, scroll positions and half-finished clicks are not lost on a day tick.
const parser = document.createElement('template');

export function morph(root, html) {
  parser.innerHTML = html;
  patchChildren(root, parser.content);
}

const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') : null);
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

function patchChildren(from, to) {
  const keyed = new Map();
  for (const n of from.childNodes) if (keyOf(n)) keyed.set(keyOf(n), n);
  let current = from.firstChild;
  for (const target of [...to.childNodes]) {
    const key = keyOf(target);
    let match = null;
    if (key) {
      if (keyed.has(key) && alike(keyed.get(key), target)) match = keyed.get(key);
    } else if (current && alike(current, target)) match = current;
    if (match) {
      if (match !== current) from.insertBefore(match, current);
      else current = current.nextSibling;
      patchNode(match, target);
    } else {
      from.insertBefore(target, current);
    }
  }
  while (current) {
    const next = current.nextSibling;
    current.remove();
    current = next;
  }
}

function patchNode(node, target) {
  if (node.nodeType !== 1) {
    if (node.nodeValue !== target.nodeValue) node.nodeValue = target.nodeValue;
    return;
  }
  for (const { name, value } of target.attributes) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  }
  for (const { name } of [...node.attributes]) {
    if (target.hasAttribute(name)) continue;
    if (name === 'open' && node.nodeName === 'DETAILS') continue; // the player's choice
    node.removeAttribute(name);
  }
  if (!node.hasAttribute('data-live')) patchChildren(node, target); // its content belongs to someone else
}
