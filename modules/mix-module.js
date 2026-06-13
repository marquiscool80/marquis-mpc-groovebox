export function createMixModule({ root }) {
  if (!root) return { init() {} };

  function init() {
    root.querySelector(".module-action")?.addEventListener("click", () => {
      root.classList.toggle("is-armed");
    });
  }

  return { init };
}
