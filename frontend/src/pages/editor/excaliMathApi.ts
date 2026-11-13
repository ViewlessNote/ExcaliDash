/**
 * Wraps the Excalidraw API handed to @excalimath/core to work around two bugs
 * in the plugin (v1.3.1):
 *
 * 1. Placement: it computes the viewport center as
 *    `(-scrollX + width / 2) / zoom`, but Excalidraw's scene coordinate is
 *    `viewportX / zoom - scrollX`. Whenever zoom != 1 the inserted element
 *    lands at a scroll-dependent offset that looks random. We shift newly
 *    inserted elements by the difference.
 *
 * 2. Editing: it replaces an edited equation/graph with a brand-new element
 *    (same id, but `version: 1`). The copy already saved on the server and held
 *    by collaborators has a higher version, so ExcaliDash's reconciliation
 *    (version wins) restores the old element on the next snapshot/sync a few
 *    seconds later. We give replaced elements a version above the existing one.
 */
export const wrapExcalidrawApiForExcaliMath = (api: any) => {
  if (!api) return api;

  const randomNonce = () => Math.floor(Math.random() * 2 ** 31);

  const updateScene = (data: any) => {
    if (!data || !Array.isArray(data.elements)) {
      return api.updateScene(data);
    }

    const existing = new Map<string, any>(
      (api.getSceneElementsIncludingDeleted?.() ?? api.getSceneElements()).map(
        (el: any) => [el.id, el],
      ),
    );

    const { scrollX, scrollY, zoom } = api.getAppState();
    const z = zoom?.value || 1;
    // correctCenter - pluginCenter, per axis
    const dx = scrollX / z - scrollX;
    const dy = scrollY / z - scrollY;
    const now = Date.now();

    const elements = data.elements.map((el: any) => {
      const prev = existing.get(el.id);
      if (!prev) {
        // New element inserted by the plugin -> fix its position.
        return { ...el, x: el.x + dx, y: el.y + dy };
      }
      if (prev !== el && (el.version ?? 0) < (prev.version ?? 0)) {
        // Replacement with a stale/reset version -> make it win reconciliation.
        return {
          ...el,
          version: (prev.version ?? 0) + 1,
          versionNonce: randomNonce(),
          updated: now,
        };
      }
      return el;
    });

    // The plugin spreads a stale full appState; only selection is intended.
    const { appState: pluginAppState, ...rest } = data;
    return api.updateScene({
      ...rest,
      elements,
      ...(pluginAppState?.selectedElementIds
        ? {
            appState: {
              selectedElementIds: pluginAppState.selectedElementIds,
            },
          }
        : {}),
    });
  };

  return new Proxy(api, {
    get(target, prop, receiver) {
      if (prop === "updateScene") return updateScene;
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
};
