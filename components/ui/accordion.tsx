"use client";

import * as React from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function Accordion({ children, defaultValue, type, value, ...props }: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  const Root = AccordionPrimitive.Root as React.ElementType;
  const resolvedDefaultValue =
    value !== undefined || defaultValue !== undefined
      ? defaultValue
      : getDefaultAccordionValue(children, type);

  if (type === "multiple") {
    return (
      <Root
        data-slot="accordion"
        type="multiple"
        value={value}
        defaultValue={resolvedDefaultValue}
        {...props}
      >
        {children}
      </Root>
    );
  }

  return (
    <Root
      data-slot="accordion"
      type="single"
      value={value}
      defaultValue={resolvedDefaultValue}
      {...props}
    >
      {children}
    </Root>
  );
}

function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("border-b border-border last:border-b-0", className)}
      {...props}
    />
  );
}

function AccordionTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group focus-visible:border-ring focus-visible:ring-ring/50 flex flex-1 cursor-pointer items-center justify-between gap-4 rounded-md py-4 text-left text-sm font-medium transition-all duration-200 ease-out outline-none hover:bg-accent/40 focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&[data-state=open]>svg]:rotate-180",
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-out" />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="overflow-hidden text-sm data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down"
      {...props}
    >
      <div className={cn("pb-4 pt-0", className)}>{children}</div>
    </AccordionPrimitive.Content>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };

function getDefaultAccordionValue(
  children: React.ReactNode,
  type: React.ComponentProps<typeof AccordionPrimitive.Root>["type"],
) {
  const firstValue = findFirstAccordionValue(children);
  if (!firstValue) return undefined;
  return type === "multiple" ? [firstValue] : firstValue;
}

function findFirstAccordionValue(children: React.ReactNode): string | undefined {
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement(child)) continue;

    const props = child.props as { value?: string; children?: React.ReactNode };
    if (typeof props.value === "string" && props.value.length > 0) {
      return props.value;
    }

    const nestedValue = findFirstAccordionValue(props.children);
    if (nestedValue) return nestedValue;
  }

  return undefined;
}
