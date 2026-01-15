/**
 * HTML injector for client script injection.
 */

export interface InjectorOptions {
  scriptUrl: string;
  serverUrl: string;
}

/**
 * Create the injection script tag.
 */
export function createInjectionScript(options: InjectorOptions): string {
  return `
<script>
(function() {
  if (window.__SOUPLE_INJECTED__) return;
  window.__SOUPLE_INJECTED__ = true;
  window.__SOUPLE_SERVER__ = "${options.serverUrl}";

  var script = document.createElement('script');
  script.src = "${options.scriptUrl}";
  script.async = true;
  script.onload = function() {
    if (window.Souple && window.Souple.init) {
      window.Souple.init({ serverUrl: "${options.serverUrl}" });
    }
  };
  document.head.appendChild(script);
})();
</script>
`;
}

/**
 * Check if content is HTML.
 */
export function isHtmlContent(contentType: string | undefined): boolean {
  if (!contentType) return false;
  return contentType.includes('text/html');
}

/**
 * Inject script into HTML content.
 */
export function injectIntoHtml(html: string, options: InjectorOptions): string {
  const script = createInjectionScript(options);

  const headMatch = html.match(/<head[^>]*>/i);
  if (headMatch && headMatch.index !== undefined) {
    const index = headMatch.index + headMatch[0].length;
    return html.slice(0, index) + script + html.slice(index);
  }

  const htmlMatch = html.match(/<html[^>]*>/i);
  if (htmlMatch && htmlMatch.index !== undefined) {
    const index = htmlMatch.index + htmlMatch[0].length;
    return `${html.slice(0, index)}<head>${script}</head>${html.slice(index)}`;
  }

  return script + html;
}

/**
 * Create a transform stream for HTML injection.
 */
export function createInjectionTransform(options: InjectorOptions): (chunk: Buffer) => Buffer {
  let injected = false;
  let buffer = '';

  return (chunk: Buffer): Buffer => {
    if (injected) {
      return chunk;
    }

    buffer += chunk.toString();

    const script = createInjectionScript(options);

    const headMatch = buffer.match(/<head[^>]*>/i);
    if (headMatch && headMatch.index !== undefined) {
      injected = true;
      const index = headMatch.index + headMatch[0].length;
      const result = buffer.slice(0, index) + script + buffer.slice(index);
      buffer = '';
      return Buffer.from(result);
    }

    if (buffer.length > 10000) {
      injected = true;
      const result = script + buffer;
      buffer = '';
      return Buffer.from(result);
    }

    return Buffer.alloc(0);
  };
}
