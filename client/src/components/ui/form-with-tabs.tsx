import { useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type FormTabItem = {
  value: string
  label: ReactNode
  content: ReactNode
}

export type FormWithTabsProps = {
  tabs: FormTabItem[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  actions?: ReactNode
  empty?: ReactNode
  tabsLabel?: string
  className?: string
  tabsListClassName?: string
  contentClassName?: string
  footerClassName?: string
}

export function FormWithTabs({
  tabs,
  value,
  defaultValue,
  onValueChange,
  actions,
  empty,
  tabsLabel,
  className,
  tabsListClassName,
  contentClassName,
  footerClassName,
}: FormWithTabsProps) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? tabs[0]?.value ?? "")
  const selectedValue =
    value ?? (tabs.some((tab) => tab.value === internalValue) ? internalValue : tabs[0]?.value ?? "")
  const selectedTab = tabs.find((tab) => tab.value === selectedValue) ?? tabs[0]

  const handleValueChange = (next: string | null) => {
    const nextValue = typeof next === "string" ? next : ""
    if (value === undefined) setInternalValue(nextValue)
    onValueChange?.(nextValue)
  }

  return (
    <Tabs value={selectedValue} onValueChange={handleValueChange} className="w-full min-w-0 gap-0!">
      <Card className={cn("w-full py-0!", className)}>
        {tabs.length > 1 ? (
          <CardHeader className="w-full border-b border-border p-0! overflow-x-auto sm:overflow-hidden">
            <TabsList
              aria-label={tabsLabel}
              className={cn(
                "h-auto! bg-background! p-0! rounded-none! gap-0! min-w-max!",
                !tabsListClassName && "w-full!",
                tabsListClassName,
              )}
            >
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="flex min-w-0 items-center gap-2 cursor-pointer shadow-none! rounded-none! h-11! sm:h-14! px-2! sm:px-3! border-b-2! border-b-transparent -mb-px data-active:border-b-primary! data-active:text-primary! data-active:bg-transparent!"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </CardHeader>
        ) : null}
        <CardContent className="px-0!">
          {selectedTab ? (
            <TabsContent value={selectedTab.value} className="outline-none">
              <div className={cn("px-4 py-6 sm:px-6 sm:py-8", contentClassName)}>
                {selectedTab.content}
              </div>
            </TabsContent>
          ) : (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground sm:px-6">
              {empty}
            </div>
          )}
        </CardContent>
        {actions ? (
          <CardFooter
            className={cn(
              "flex flex-wrap justify-end gap-3 px-4 py-4 sm:px-6 border-t border-border",
              footerClassName,
            )}
          >
            {actions}
          </CardFooter>
        ) : null}
      </Card>
    </Tabs>
  )
}
