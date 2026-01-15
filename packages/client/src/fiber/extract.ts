/**
 * React Fiber information extraction utilities.
 */

import type { ComponentInfo } from '@souple/shared';
import { type FiberNode, getDevToolsHook } from './detect.js';

/**
 * Gets the Fiber node for a DOM element using React DevTools hook.
 */
export function getFiberFromElement(element: Element): FiberNode | null {
  const hook = getDevToolsHook();
  if (!hook) return null;

  for (const renderer of hook.renderers.values()) {
    const fiber = renderer.findFiberByHostInstance(element);
    if (fiber) return fiber;
  }

  return null;
}

/**
 * Extracts component information from a DOM element via its Fiber node.
 */
export function extractComponentInfo(element: Element): ComponentInfo | null {
  const fiber = getFiberFromElement(element);
  if (!fiber) return null;

  const componentFiber = findComponentFiber(fiber);
  if (!componentFiber) return null;

  const fiberType = componentFiber.type as { name?: string; displayName?: string };
  const name = fiberType.displayName ?? fiberType.name ?? 'Anonymous';
  const ownerChain = buildOwnerChain(componentFiber);

  return {
    name,
    displayName: fiberType.displayName,
    sourceFile: componentFiber._debugSource?.fileName,
    sourceLine: componentFiber._debugSource?.lineNumber,
    ownerChain,
  };
}

/**
 * Find the component fiber by traversing up the tree.
 */
function findComponentFiber(fiber: FiberNode): FiberNode | null {
  let componentFiber = fiber;
  while (componentFiber && typeof componentFiber.type === 'string') {
    if (!componentFiber.return) break;
    componentFiber = componentFiber.return;
  }

  if (!componentFiber || typeof componentFiber.type === 'string') {
    return null;
  }

  return componentFiber;
}

/**
 * Build the owner chain from the component fiber.
 */
function buildOwnerChain(componentFiber: FiberNode): string[] {
  const ownerChain: string[] = [];
  let owner = componentFiber._debugOwner;
  while (owner && ownerChain.length < 5) {
    const ownerName = getOwnerName(owner);
    if (ownerName && !ownerName.startsWith('_')) {
      ownerChain.push(ownerName);
    }
    owner = owner._debugOwner;
  }
  return ownerChain;
}

/**
 * Extract the name from an owner fiber.
 */
function getOwnerName(owner: { type: unknown }): string | undefined {
  if (typeof owner.type === 'string') {
    return owner.type;
  }
  const typeObj = owner.type as { displayName?: string; name?: string };
  return typeObj.displayName ?? typeObj.name;
}
