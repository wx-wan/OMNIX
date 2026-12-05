import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CheckCheck, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const ButtonSaveDemo = ({
  onClick,
  disabled,
  loading = false,
  type = "button",
  form,
  className,
  children,
}: {
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  /** 提交中：图标换成旋转加载图标，并保持禁用。 */
  loading?: boolean;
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
      disabled={disabled || loading}
      className={cn(
        "hover:-translate-y-1 transition-transform duration-200 bg-green-500! text-white! hover:bg-green-500/80! rounded-md",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <CheckCheck className="size-4" />
      )}
      {children ?? t("Save Changes")}
    </Button>
  );
};

export default ButtonSaveDemo;
