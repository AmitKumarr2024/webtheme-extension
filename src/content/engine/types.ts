import type { ThemeConfig } from "@shared/types";

export interface ThemeEngine {
  apply(config: ThemeConfig): void;
  update(config: ThemeConfig): void;
  remove(): void;
}
