"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

export type Tab = {
  title: string;
  value: string;
  content?: ReactNode;
  /** 业务组件可用自定义名片式标签替换纯文本标题。 */
  label?: ReactNode;
};

export type TabsProps = {
  tabs: Tab[];
  containerClassName?: string;
  activeTabClassName?: string;
  activeLabelClassName?: string;
  tabClassName?: string;
  contentClassName?: string;
  stackClassName?: string;
  /** stack=原堆叠动画；panel=仅渲染当前内容，适合可变高度表单。 */
  mode?: "stack" | "panel";
  /** 业务组件可外部控制当前项；不传则保持原组件的自主行为。 */
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
};

const tabs = [
  {
    title: "Product",
    value: "product",
    content: (
      <div className="w-full overflow-hidden relative rounded-2xl p-10 text-xl md:text-4xl font-bold text-foreground bg-muted h-[300px] border border-border">
        <p>Product Tab</p>
      </div>
    ),
  },
  {
    title: "Services",
    value: "services",
    content: (
      <div className="w-full overflow-hidden relative rounded-2xl p-10 text-xl md:text-4xl font-bold text-foreground bg-muted h-[300px] border border-border">
        <p>Services tab</p>
      </div>
    ),
  },
  {
    title: "Playground",
    value: "playground",
    content: (
      <div className="w-full overflow-hidden relative rounded-2xl p-10 text-xl md:text-4xl font-bold text-foreground bg-muted h-[300px] border border-border">
        <p>Playground tab</p>
      </div>
    ),
  },
  {
    title: "Content",
    value: "content",
    content: (
      <div className="w-full overflow-hidden relative rounded-2xl p-10 text-xl md:text-4xl font-bold text-foreground bg-muted h-[300px] border border-border">
        <p>Content tab</p>
      </div>
    ),
  },
  {
    title: "Random",
    value: "random",
    content: (
      <div className="w-full overflow-hidden relative rounded-2xl p-10 text-xl md:text-4xl font-bold text-foreground bg-muted h-[300px] border border-border">
        <p>Random tab</p>
      </div>
    ),
  },
];

export const Tabs = ({
  tabs,
  containerClassName,
  activeTabClassName,
  activeLabelClassName,
  tabClassName,
  contentClassName,
  stackClassName,
  mode = "stack",
  activeIndex,
  onActiveIndexChange,
}: TabsProps) => {
  const [uncontrolledActiveIdx, setUncontrolledActiveIdx] = useState(0);
  const [hovering, setHovering] = useState(false);
  const activeIdx = Math.max(0, Math.min(activeIndex ?? uncontrolledActiveIdx, Math.max(0, tabs.length - 1)));

  const handleSelect = (idx: number) => {
    onActiveIndexChange?.(idx);
    if (activeIndex === undefined) setUncontrolledActiveIdx(idx);
  };

  const reorderedTabs = [
    tabs[activeIdx],
    ...tabs.filter((_, i) => i !== activeIdx),
  ].filter(Boolean) as Tab[];

  return (
    <>
      <div
        className={cn(
          "flex flex-row items-center justify-start [perspective:1000px] relative overflow-auto sm:overflow-visible no-visible-scrollbar max-w-full w-full",
          containerClassName,
        )}
      >
        {tabs.map((tab, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => handleSelect(idx)}
              onMouseEnter={() => setHovering(true)}
              onMouseLeave={() => setHovering(false)}
              className={cn("relative px-4 py-2 rounded-full", tabClassName)}
              style={{ transformStyle: "preserve-3d" }}
            >
              {isActive && (
                <motion.div
                  layoutId="clickedbutton"
                  transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
                  className={cn(
                    "absolute inset-0 bg-primary rounded-full",
                    activeTabClassName,
                  )}
                />
              )}
              <span
                className={cn(
                  "relative block text-sm",
                  isActive ? cn("text-background", activeLabelClassName) : "text-foreground",
                )}
              >
                {tab.label ?? tab.title}
              </span>
            </button>
          );
        })}
      </div>

      {mode === "stack" ? (
        <FadeInStack
          tabs={reorderedTabs}
          hovering={hovering}
          className={cn("mt-10", contentClassName)}
          containerClassName={stackClassName}
        />
      ) : (
        <div className={cn("mt-6", stackClassName)}>
          <AnimatePresence mode="wait" initial={false}>
            {tabs[activeIdx] ? (
              <motion.div
                key={tabs[activeIdx].value}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className={cn("w-full", contentClassName)}
              >
                {tabs[activeIdx].content}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      )}
    </>
  );
};

type FadeInStackProps = {
  className?: string;
  containerClassName?: string;
  tabs: Tab[];
  hovering?: boolean;
};

export const FadeInStack = ({ className, containerClassName, tabs, hovering }: FadeInStackProps) => {
  return (
    <div className={cn("relative w-full h-[300px]", containerClassName)}>
      {tabs.map((tab, idx) => (
        <motion.div
          key={tab.value}
          layoutId={tab.value}
          style={{
            scale: 1 - idx * 0.1,
            top: hovering ? idx * -15 : 0,
            zIndex: -idx,
            opacity: idx < 3 ? 1 - idx * 0.1 : 0,
          }}
          animate={{
            y: idx === 0 ? [0, 40, 0] : 0,
          }}
          className={cn("w-full h-full absolute top-0 left-0", className)}
        >
          {tab.content}
        </motion.div>
      ))}
    </div>
  );
};

export default function AnimatedTabMotion() {
  return (
    <>
      <div className="[perspective:1000px] relative flex flex-col max-w-5xl mx-auto w-full items-start justify-start mb-13">
        <Tabs tabs={tabs} />
      </div>
    </>
  );
}
