"use client";

import Swal, { type SweetAlertIcon } from "sweetalert2";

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

function themedOptions() {
  return {
    background: "var(--card)",
    color: "var(--foreground)",
    confirmButtonColor: "var(--primary)",
    cancelButtonColor: "var(--secondary)",
    buttonsStyling: true,
    customClass: {
      popup: "!rounded-2xl !border !border-border !bg-card",
      title: "!text-foreground",
      htmlContainer: "!text-muted-foreground",
      confirmButton: "!rounded-xl !px-5 !py-2.5 !font-semibold",
      cancelButton: "!rounded-xl !px-5 !py-2.5 !font-semibold",
    },
  };
}

export async function showSuccess({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "success",
    title,
    text,
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
  });
}

export async function showErrorToast({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "error",
    title,
    text,
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
  });
}
export async function showError({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "error",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showWarning({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "warning",
    title,
    text,
    confirmButtonText: "OK",
  });
}

export async function showInfo({ title, text }: AlertMessage) {
  return Swal.fire({
    ...themedOptions(),
    icon: "info",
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

