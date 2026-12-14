# @tensorpass/aiconnect-elements

The AI Connect interface modules as custom elements, for a page without React, such as a WordPress page. One script holds React, the modules and their styles; the page writes `<aiconnect-chat>` or `<aiconnect-search>` where the module goes.

```html
<script src="https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js" defer></script>
<aiconnect-chat variant="popup" mcp="/api/mcp" credit></aiconnect-chat>
```

`@0.1` loads the latest 0.1 release from jsDelivr. Pin a full version, such as `@0.1.23`, to keep one release.

The `credit` attribute draws the TensorPass credit under the question box, left out inside the TensorPass app's own browser and kept in Chrome on Android when the app answers the page over the local connection; `credit='{"href": "https://example.com/ai"}'` points its link at your own page. A child with `slot="footer"` adds your own line beside it.

`dist/aiconnect-loader.js`, under 10 KB and about 4 KB with gzip, loads the script only when the visitor reaches for a chat. `dist/aiconnect-callback.js` is the sign in return page's script.

Docs: https://tensorpass.app/docs/modules/web-components.

Apache License 2.0. The names AI Connect, AI Wallet and TensorPass and the TensorPass mark are not licensed.
