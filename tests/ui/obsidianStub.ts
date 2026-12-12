// Minimal stand-in for the `obsidian` module so components can mount under jsdom.
export const setIcon = (el: HTMLElement, name: string) => el.setAttribute("data-icon", name);
export const moment = (d: Date) => ({ format: () => d.toISOString().slice(0, 10) });
export class Menu {
  addItem() {
    return this;
  }
  addSeparator() {
    return this;
  }
  showAtMouseEvent() {}
}
export class Notice {}
