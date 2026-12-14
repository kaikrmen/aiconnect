// `<aiconnect-search>`: the search bar that answers, with the answer streaming in a card under it.

import { AiSearch } from '@tensorpass/aiconnect-react';
import { SHARED_ATTRIBUTES } from './moduleAttributes.ts';
import { ModuleElement } from './ModuleElement.tsx';
import type { SharedProps } from './ModuleElement.tsx';

export class SearchElement extends ModuleElement {
  static observedAttributes = SHARED_ATTRIBUTES;

  protected module(props: SharedProps) {
    return <AiSearch {...props} />;
  }
}
