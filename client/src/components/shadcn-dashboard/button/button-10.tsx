import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const ButtonSaveDemo = ({
  onClick,
  disabled,
  type = "button",
  form,
  className,
  children,
}: {
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  form?: string;
  className?: string;
  children?: ReactNode;
}) => {
  const { t } = useTranslation();
  return (
    <Button
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "hover:-translate-y-1 transition-transform duration-200 bg-green-500! text-white! hover:bg-green-500/80! rounded-md",
        className,
      )}
    >
      <CheckCheck className="size-4" />
      {children ?? t("Save Changes")}
    </Button>
  );
};

export default ButtonSaveDemo;
