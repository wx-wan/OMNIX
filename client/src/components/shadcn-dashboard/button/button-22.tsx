"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Phase = "idle" | "eating" | "done";

// Built from plain elements so the lid can swing on a real hinge
function TrashCan() {
  return (
    <span data-can className="relative z-20 block h-5 w-4">
      {/* Lid, hinged on its bottom left corner like a door */}
      <span data-lid className="absolute inset-x-0 top-0.5 block h-1 origin-bottom-left">
        <span className="absolute top-0 left-1/2 block h-0.5 w-1.5 -translate-x-1/2 -translate-y-full rounded-t-sm bg-current" />
        <span className="block size-full rounded-sm bg-current" />
      </span>
      {/* Body */}
      <span className="absolute inset-x-0.5 top-2 bottom-0 flex justify-center gap-1 rounded-b-sm bg-current pt-1">
        <span className="bg-background/70 block h-2 w-px rounded-full" />
        <span className="bg-background/70 block h-2 w-px rounded-full" />
      </span>
    </span>
  );
}

export default function Button22({
  onClick,
  disabled = false,
  className,
  children,
}: {
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate();
  const canRef = useRef<HTMLSpanElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const label = (children ?? t("Delete")).toString();

  const handleClick = async () => {
    if (disabled) return;
    if (phase === "done") {
      setPhase("idle");
      return;
    }
    if (phase !== "idle") return;
    if (reduce) {
      setPhase("done");
      await onClick?.();
      return;
    }
    setPhase("eating");

    const can = canRef.current?.getBoundingClientRect();
    if (!can) return;
    const mouthX = can.left + can.width / 2;
    const mouthY = can.top + can.height * 0.35;

    await animate(
      "[data-lid]",
      { rotate: -115, y: -1 },
      { duration: 0.35, ease: [0.34, 1.56, 0.64, 1] },
    );

    const letters = letterRefs.current.filter(Boolean) as HTMLSpanElement[];
    await Promise.all(
      letters.map((letter, order) => {
        const box = letter.getBoundingClientRect();
        const dx = mouthX - (box.left + box.width / 2);
        const dy = mouthY - (box.top + box.height / 2);
        return animate(
          letter,
          {
            x: [0, dx * 0.6, dx, dx],
            y: [0, dy - 18, dy - 8, dy + 6],
            rotate: [0, -40, -90, -120],
            scale: [1, 0.95, 0.75, 0.5],
            opacity: [1, 1, 1, 0],
          },
          { duration: 0.5, delay: order * 0.08, ease: "easeInOut", times: [0, 0.5, 0.8, 1] },
        );
      }),
    );

    await animate("[data-lid]", { rotate: 0, y: 0 }, { type: "spring", stiffness: 600, damping: 14 });
    setPhase("done");
    animate("[data-can]", { rotate: [0, -10, 8, -4, 0] }, { duration: 0.4 });
    await onClick?.();
  };

  const showLabel = phase !== "done";

  return (
    <motion.button
      ref={scope}
      type="button"
      layout
      onClick={handleClick}
      disabled={disabled}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      aria-label={phase === "done" ? t("Deleted") : label}
      className={cn(
        buttonVariants({ variant: "destructive", size: "default" }),
        "flex cursor-pointer items-center justify-center rounded-lg outline-none",
        showLabel ? "gap-2.5" : "w-8",
        className,
      )}
    >
      <motion.span layout="position" ref={canRef} className="relative z-20 flex">
        <TrashCan />
      </motion.span>
      {showLabel && (
        <span aria-hidden className="flex">
          {label.split("").map((char, index) => (
            <span
              key={index}
              ref={(node) => {
                letterRefs.current[index] = node;
              }}
              className="relative z-10 inline-block"
            >
              {char}
            </span>
          ))}
        </span>
      )}
    </motion.button>
  );
}
