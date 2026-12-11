import type { ButtonHTMLAttributes } from "react";

export type MenuButtonVariant = "primary" | "secondary" | "ghost";

export interface MenuButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MenuButtonVariant;
  block?: boolean;
}

/** Shared button styling so every screen has the same interaction language. */
export function MenuButton({
  variant = "secondary",
  block = false,
  className,
  type = "button",
  ...rest
}: MenuButtonProps) {
  const classes = [
    "menu-button",
    `menu-button--${variant}`,
    block ? "menu-button--block" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return <button className={classes} type={type} {...rest} />;
}
