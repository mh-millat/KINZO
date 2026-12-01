"use client";

import { useEffect, useState } from "react";
import { Save, Truck } from "lucide-react";
import { showError, showSuccess } from "@/lib/sweetalert";

type Settings = {
  insideDhakaChargeMinor: number;
  outsideDhakaChargeMinor: number;
};

export default function AdminDeliveryPage() {
  const [settings, setSettings] = useState<Settings>({
    insideDhakaChargeMinor: 7000,
    outsideDhakaChargeMinor: 13000,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/delivery-settings", {
          cache: "no-store",
        });
        const payload = await response.json();

        if (!response.ok || !payload?.success) {
          throw new Error(payload?.message || "Could not load delivery settings.");
        }

        if (active) setSettings(payload.data);
      } catch (error) {
        if (active) {
          showError({
            title: "Could not load settings",
            text: error instanceof Error ? error.message : "Please try again.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  function updateAmount(key: keyof Settings, value: string) {
    const amount = value === "" ? 0 : Number(value);
    setSettings((current) => ({
      ...current,
      [key]: Number.isFinite(amount) && amount >= 0
        ? Math.round(amount * 100)
        : current[key],
    }));
  }

  async function saveSettings() {
    if (
      !Number.isSafeInteger(settings.insideDhakaChargeMinor) ||
      !Number.isSafeInteger(settings.outsideDhakaChargeMinor) ||
      settings.insideDhakaChargeMinor < 0 ||
      settings.outsideDhakaChargeMinor < 0
    ) {
      await showError({
        title: "Invalid delivery charge",
        text: "Please enter valid non-negative amounts.",
      });
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/admin/delivery-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || "Delivery settings could not be saved.");
      }

      setSettings(payload.data);
      await showSuccess({ title: "Delivery charges updated" });
    } catch (error) {
      await showError({
        title: "Save failed",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <Truck size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Delivery Settings</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Set delivery charges for Dhaka and all other districts.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading delivery settings...
          </p>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Inside Dhaka</span>
                <span className="block text-xs text-muted-foreground">
                  Delivery charge within Dhaka district
                </span>
                <div className="flex items-center rounded-xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <span className="text-muted-foreground">?</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={settings.insideDhakaChargeMinor / 100}
                    onChange={(event) =>
                      updateAmount("insideDhakaChargeMinor", event.target.value)
                    }
                    className="w-full bg-transparent px-3 py-3 text-base font-semibold outline-none"
                  />
                </div>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold">Outside Dhaka</span>
                <span className="block text-xs text-muted-foreground">
                  Delivery charge for every other district
                </span>
                <div className="flex items-center rounded-xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
                  <span className="text-muted-foreground">?</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={settings.outsideDhakaChargeMinor / 100}
                    onChange={(event) =>
                      updateAmount("outsideDhakaChargeMinor", event.target.value)
                    }
                    className="w-full bg-transparent px-3 py-3 text-base font-semibold outline-none"
                  />
                </div>
              </label>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Changes apply to new orders only. Existing orders remain unchanged.
              </p>
              <button
                type="button"
                onClick={saveSettings}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={17} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
