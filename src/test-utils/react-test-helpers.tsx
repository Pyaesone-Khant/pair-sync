import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';

export interface VirtualDomNode {
  nodeType: number;
  tagName?: string;
  nodeName: string;
  nodeValue?: string;
  textContent: string;
  childNodes: VirtualDomNode[];
  children: VirtualDomNode[];
  style: Record<string, string>;
  attributes: Record<string, string>;
  listeners: Record<string, Array<() => void>>;
  ownerDocument: VirtualDocument | null;
  parentNode: VirtualDomNode | null;
  appendChild: (child: VirtualDomNode) => VirtualDomNode;
  removeChild: (child: VirtualDomNode) => VirtualDomNode;
  insertBefore: (child: VirtualDomNode, ref: VirtualDomNode | null) => VirtualDomNode;
  setAttribute: (key: string, value: string) => void;
  removeAttribute: (key: string) => void;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

interface VirtualDocument {
  nodeType: number;
  documentElement: VirtualDomNode;
  body: VirtualDomNode;
  activeElement: VirtualDomNode | null;
  defaultView: typeof globalThis;
  addEventListener: () => void;
  removeEventListener: () => void;
  createElement: (tag: string) => VirtualDomNode;
  createTextNode: (text: string) => VirtualDomNode;
  createComment: (text: string) => VirtualDomNode;
}

function createVirtualElement(tag: string, ownerDoc: VirtualDocument | null): VirtualDomNode {
  const node: VirtualDomNode = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    nodeName: tag.toUpperCase(),
    childNodes: [],
    children: [],
    style: {},
    attributes: {},
    listeners: {},
    ownerDocument: ownerDoc,
    parentNode: null,
    get textContent() {
      return this.childNodes.map(collectText).join('');
    },
    set textContent(value: string) {
      this.childNodes = [];
      this.children = [];
      if (value !== undefined && value !== null && String(value) !== '' && ownerDoc) {
        const textNode = ownerDoc.createTextNode(String(value));
        textNode.parentNode = this;
        this.childNodes.push(textNode);
      }
    },
    appendChild(child) {
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.childNodes.push(child);
      if (child.nodeType === 1) {
        this.children.push(child);
      }
      return child;
    },
    removeChild(child) {
      this.childNodes = this.childNodes.filter((n) => n !== child);
      this.children = this.children.filter((n) => n !== child);
      child.parentNode = null;
      return child;
    },
    insertBefore(child, ref) {
      if (!ref) {
        return this.appendChild(child);
      }
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
      const idx = this.childNodes.indexOf(ref);
      if (idx === -1) {
        return this.appendChild(child);
      }
      child.parentNode = this;
      this.childNodes.splice(idx, 0, child);
      this.children = this.childNodes.filter((n) => n.nodeType === 1);
      return child;
    },
    setAttribute(key, value) {
      this.attributes[key] = String(value);
    },
    removeAttribute(key) {
      delete this.attributes[key];
    },
    addEventListener(event, listener) {
      if (!this.listeners[event]) {
        this.listeners[event] = [];
      }
      this.listeners[event].push(listener);
    },
    removeEventListener(event, listener) {
      if (!this.listeners[event]) return;
      this.listeners[event] = this.listeners[event].filter((l) => l !== listener);
    },
  };
  Object.defineProperty(node, 'firstChild', {
    get() {
      return node.childNodes[0] ?? null;
    },
  });
  return node;
}

let isDomInitialized = false;

/**
 * Installs a lightweight deterministic virtual DOM on globalThis so React 19
 * components and hooks execute in pure Node Vitest runs without jsdom overhead.
 */
export function ensureTestDom(): VirtualDocument {
  const g = globalThis as unknown as Record<string, unknown>;
  if (isDomInitialized && g.document) {
    return g.document as VirtualDocument;
  }

  g.IS_REACT_ACT_ENVIRONMENT = true;

  function StubNode() {}
  function StubElement() {}
  function StubHTMLIFrameElement() {}

  const doc: VirtualDocument = {
    nodeType: 9,
    documentElement: createVirtualElement('html', null),
    body: createVirtualElement('body', null),
    activeElement: null,
    defaultView: globalThis,
    addEventListener: () => {},
    removeEventListener: () => {},
    createElement(tag) {
      return createVirtualElement(tag, doc);
    },
    createTextNode(text) {
      return {
        nodeType: 3,
        nodeName: '#text',
        nodeValue: String(text),
        textContent: String(text),
        childNodes: [],
        children: [],
        style: {},
        attributes: {},
        listeners: {},
        ownerDocument: doc,
        parentNode: null,
        appendChild: (c) => c,
        removeChild: (c) => c,
        insertBefore: (c) => c,
        setAttribute: () => {},
        removeAttribute: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    },
    createComment(text) {
      return {
        nodeType: 8,
        nodeName: '#comment',
        nodeValue: String(text),
        textContent: '',
        childNodes: [],
        children: [],
        style: {},
        attributes: {},
        listeners: {},
        ownerDocument: doc,
        parentNode: null,
        appendChild: (c) => c,
        removeChild: (c) => c,
        insertBefore: (c) => c,
        setAttribute: () => {},
        removeAttribute: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    },
  };

  doc.documentElement.ownerDocument = doc;
  doc.body.ownerDocument = doc;

  g.window = globalThis;
  g.document = doc;
  g.Node = StubNode;
  g.Element = StubElement;
  g.HTMLElement = StubElement;
  g.HTMLIFrameElement = StubHTMLIFrameElement;

  isDomInitialized = true;
  return doc;
}

function collectText(node: VirtualDomNode): string {
  if (node.nodeType === 3) {
    return node.nodeValue ?? '';
  }
  return node.childNodes.map(collectText).join('');
}

function findAllNodes(
  root: VirtualDomNode,
  predicate: (node: VirtualDomNode) => boolean
): VirtualDomNode[] {
  const results: VirtualDomNode[] = [];
  if (predicate(root)) {
    results.push(root);
  }
  for (const child of root.childNodes) {
    results.push(...findAllNodes(child, predicate));
  }
  return results;
}

export interface RenderedComponentHandle {
  container: VirtualDomNode;
  textContent: () => string;
  findByTestId: (testId: string) => VirtualDomNode | null;
  findByLabel: (label: string) => VirtualDomNode | null;
  findAllByTag: (tagName: string) => VirtualDomNode[];
  press: (node: VirtualDomNode | null) => void;
  rerender: (nextElement: React.ReactElement) => void;
  unmount: () => void;
}

/**
 * Renders a React element inside React 19 `act()` using the lightweight test DOM.
 */
export function renderComponent(element: React.ReactElement): RenderedComponentHandle {
  const doc = ensureTestDom();
  const container = doc.createElement('div');
  let root: Root | null = null;

  act(() => {
    root = createRoot(container as unknown as Element);
    root.render(element);
  });

  return {
    container,
    textContent: () => collectText(container),
    findByTestId: (testId) =>
      findAllNodes(container, (n) => n.attributes['data-testid'] === testId)[0] ?? null,
    findByLabel: (label) =>
      findAllNodes(container, (n) => n.attributes['aria-label'] === label)[0] ?? null,
    findAllByTag: (tagName) =>
      findAllNodes(container, (n) => n.tagName === tagName.toUpperCase()),
    press: (node) => {
      if (!node) {
        throw new Error('Cannot press null node');
      }
      const clickHandlers = node.listeners['click'] ?? [];
      const propKey = Object.keys(node).find((k) => k.startsWith('__reactProps$'));
      const reactProps = propKey
        ? ((node as unknown as Record<string, { onClick?: () => void }>)[propKey])
        : undefined;

      act(() => {
        if (typeof reactProps?.onClick === 'function') {
          reactProps.onClick();
        } else {
          for (const listener of clickHandlers) {
            listener();
          }
        }
      });
    },
    rerender: (nextElement) => {
      act(() => {
        root?.render(nextElement);
      });
    },
    unmount: () => {
      act(() => {
        root?.unmount();
      });
    },
  };
}

export interface RenderedHookHandle<TProps, TResult> {
  result: { current: TResult };
  rerender: (nextProps: TProps) => void;
  unmount: () => void;
}

/**
 * Mounts a hook inside a test harness component using React 19 `act()`.
 */
export function renderHook<TProps, TResult>(
  useHook: (props: TProps) => TResult,
  initialProps: TProps
): RenderedHookHandle<TProps, TResult> {
  const result = { current: undefined as unknown as TResult };

  function HookHarness({ hookProps }: { hookProps: TProps }) {
    result.current = useHook(hookProps);
    return null;
  }

  const handle = renderComponent(React.createElement(HookHarness, { hookProps: initialProps }));

  return {
    result,
    rerender: (nextProps) => {
      handle.rerender(React.createElement(HookHarness, { hookProps: nextProps }));
    },
    unmount: () => {
      handle.unmount();
    },
  };
}
