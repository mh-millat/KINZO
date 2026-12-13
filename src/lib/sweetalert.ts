import type { SweetAlertIcon, SweetAlertOptions } from "sweetalert2";

type AlertMessage = {
  title: string;
  text?: string;
};

type ConfirmOptions = {
  title: string;
  text?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  icon?: SweetAlertIcon;
};

async function showAlert(options: SweetAlertOptions) {
  const { default: Swal } = await import("sweetalert2");
  return Swal.fire(options);
}

function themedOptions(): SweetAlertOptions {
  return {
    position: "center",
    width: "min(92vw, 22rem)",
    padding: "1.15rem",
    background: "#ffffff",
    color: "#0F172A",
    backdrop: "rgba(15, 23, 42, 0.42)",
    confirmButtonColor: "#4F46E5",
    cancelButtonColor: "#F59E0B",
    buttonsStyling: true,
    customClass: {
      popup:
        "!rounded-2xl !border !border-slate-200 !bg-white !shadow-2xl",
      title: "!text-sm !font-semibold !text-slate-900",
      htmlContainer: "!text-xs !text-slate-600",
      confirmButton:
        "!rounded-xl !px-4 !py-2 !text-xs !font-semibold !text-white",
      cancelButton:
        "!rounded-xl !px-4 !py-2 !text-xs !font-semibold !text-[#0D0F14]",
      timerProgressBar: "!bg-[#4F46E5]",
    },
  };
}

export async function showSuccess({ title, text }: AlertMessage) {
  return showAlert({
    ...themedOptions(),
    icon: "success",
    iconColor: "#4F46E5",
    title,
    text,
    showConfirmButton: false,
    timer: 2000,
    timerProgressBar: true,
  });
}

export async function showErrorToast({ title, text }: AlertMessage) {
  return showAlert({
    ...themedOptions(),
    icon: "error",
    iconColor: "#F59E0B",
    title,
    text,
    showConfirmButton: false,
    timer: 2800,
    timerProgressBar: true,
  });
}

export async function showError({ title, text }: AlertMessage) {
  return showAlert({
    ...themedOptions(),
    icon: "error",
    iconColor: "#F59E0B",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showWarning({ title, text }: AlertMessage) {
  return showAlert({
    ...themedOptions(),
    icon: "warning",
    iconColor: "#F59E0B",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showInfo({ title, text }: AlertMessage) {
  return showAlert({
    ...themedOptions(),
    icon: "info",
    iconColor: "#4F46E5",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showConfirm({
  title,
  text,
  confirmButtonText = "Yes, continue",
  cancelButtonText = "Cancel",
  icon = "warning",
}: ConfirmOptions): Promise<boolean> {
  const result = await showAlert({
    ...themedOptions(),
    icon,
    iconColor: "#F59E0B",
    title,
    text,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
}
