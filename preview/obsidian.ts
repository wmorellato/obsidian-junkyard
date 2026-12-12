// Browser stand-in for the `obsidian` module, used only by the preview harness.
import { createElement, icons } from "lucide";

const pascal = (name: string) => name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

export function setIcon(el: HTMLElement, name: string) {
  const node = (icons as Record<string, unknown>)[pascal(name)];
  el.innerHTML = "";
  if (node) el.appendChild(createElement(node as Parameters<typeof createElement>[0], { class: "svg-icon" }));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Tiny moment-compatible formatter covering the tokens Junkyard uses. */
export function moment(d: Date) {
  return {
    format(f: string) {
      return f.replace(/dddd|ddd|MMMM|MMM|YYYY|HH|mm|D/g, (t) => {
        switch (t) {
          case "dddd": return DAYS[d.getDay()]!;
          case "ddd": return DAYS[d.getDay()]!.slice(0, 3);
          case "MMMM": return d.toLocaleString("en", { month: "long" });
          case "MMM": return MONTHS[d.getMonth()]!;
          case "YYYY": return String(d.getFullYear());
          case "HH": return pad(d.getHours());
          case "mm": return pad(d.getMinutes());
          default: return String(d.getDate());
        }
      });
    },
  };
}

export class Menu {
  addItem() { return this; }
  addSeparator() { return this; }
  showAtMouseEvent() {}
}
export class Notice {}
