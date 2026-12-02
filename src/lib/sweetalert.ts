"use client";

import Swal, { type SweetAlertIcon, type SweetAlertOptions } from "sweetalert2";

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

function themedOptions(): SweetAlertOptions {
  return {
    position: "center",
    width: "min(92vw, 22rem)",
    padding: "1.15rem",
    background: "#151922",
    color: "#F3F4F8",
    backdrop: "rgba(13, 15, 20, 0.72)",
    confirmButtonColor: "#6C47FF",
    cancelButtonColor: "#F59E0B",
    buttonsStyling: true,
    customClass: {
      popup:
        "!rounded-2xl !border !border-white/10 !bg-[#151922]/95 !shadow-2xl !backdrop-blur-xl",
      title: "!text-sm !font-semibold !text-[#F3F4F8]",
      htmlContainer: "!text-xs !text-[#9CA3B8]",
      confirmButton:
        "!rounded-xl !px-4 !py-2 !text-xs !font-semibold !text-white",
      cancelButton:
        "!rounded-xl !px-4 !py-2 !text-xs !font-semibold !text-[#0D0F14]",
      timerProgressBar: "!bg-[#6C47FF]",
    },
  };
}

export async function showSuccess({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "success",
    iconColor: "#6C47FF",
    title,
    text,
    showConfirmButton: false,
    timer: 2000,
    timerProgressBar: true,
  });
}

export async function showErrorToast({ title, text }: AlertMessage) {
  return Swal.fire({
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
  return Swal.fire({
    ...themedOptions(),
    icon: "error",
    iconColor: "#F59E0B",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showWarning({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "warning",
    iconColor: "#F59E0B",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showInfo({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "info",
    iconColor: "#6C47FF",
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
  const result = await Swal.fire({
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
