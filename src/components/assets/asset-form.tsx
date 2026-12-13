"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, ImagePlus, Loader2, Save, Trash2, Upload } from "lucide-react";
import { createAssetAction, updateAssetAction } from "@/server/actions/assets";
import type { ActionState } from "@/lib/form";
import { ASSET_CONDITIONS, ASSET_STATUSES, type KnownManufacturer, type KnownSupplier } from "@/lib/constants";
import { prepareAssetImage } from "@/lib/client-image";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { AssetImage } from "@/components/assets/asset-image";

type Option = { id: string; name: string };
type Wing = Option;
type Department = { id: string; name: string; wingId: string };
type Room = { id: string; name: string; number: string; departmentId: string };
type Employee = { id: string; employeeCode: string; user: { name: string }; wingId: string; department: { name: string } };
type Category = { id: string; name: string; code?: string; prefix: string };

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-[11px] text-critical">{errors[0]}</p>;
}

export type AssetFormDefaults = {
  name?: string;
  categoryId?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  manufacturer?: string;
  purchaseDate?: string;
  purchasePrice?: string;
  currency?: string;
  warrantyStart?: string;
  warrantyEnd?: string;
  supplier?: string;
  invoiceNumber?: string;
  condition?: string;
  status?: string;
  wingId?: string;
  departmentId?: string;
  roomId?: string;
  currentAssigneeId?: string;
  ipAddress?: string;
  macAddress?: string;
  specifications?: string;
  description?: string;
  imageUrl?: string;
};

export function AssetForm({
  mode,
  assetId,
  defaults,
  categories,
  manufacturers,
  suppliers,
  wings,
  departments,
  rooms,
  employees,
  canAssign,
}: {
  mode: "create" | "edit";
  assetId?: string;
  defaults?: AssetFormDefaults;
  categories: Category[];
  manufacturers: KnownManufacturer[];
  suppliers: KnownSupplier[];
  wings: Wing[];
  departments: Department[];
  rooms: Room[];
  employees: Employee[];
  canAssign: boolean;
}) {
  const t = useTranslations("assets");
  const tc = useTranslations("common");
  const ts = useTranslations("status.asset");
  const tcond = useTranslations("status.condition");
  const router = useRouter();
  const action = mode === "create" ? createAssetAction : updateAssetAction;
  const [state, formAction, pending] = useActionState<ActionState | undefined, FormData>(action, undefined);
  const [categoryId, setCategoryId] = useState(defaults?.categoryId ?? "");
  const [manufacturer, setManufacturer] = useState(defaults?.manufacturer ?? "");
  const [wingId, setWingId] = useState(defaults?.wingId ?? "");
  const [departmentId, setDepartmentId] = useState(defaults?.departmentId ?? "");
  const [roomId, setRoomId] = useState(defaults?.roomId ?? "");
  const [imagePreview, setImagePreview] = useState<string | null>(defaults?.imageUrl ?? null);
  const [imageData, setImageData] = useState<string>("");
  const [removeImage, setRemoveImage] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (mode === "edit" && state?.ok) {
      toast.success(state.message ?? tc("saved"));
      router.refresh();
    }
  }, [mode, state, tc, router]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const visibleDepartments = wingId ? departments.filter((department) => department.wingId === wingId) : [];
  const visibleRooms = departmentId ? rooms.filter((room) => room.departmentId === departmentId) : [];
  const visibleEmployees = wingId ? employees.filter((employee) => employee.wingId === wingId) : employees;

  async function handleImagePick(file: File | undefined) {
    if (!file) return;
    setProcessingImage(true);
    try {
      const prepared = await prepareAssetImage(file);
      setImagePreview(prepared.dataUrl);
      setImageData(prepared.dataUrl);
      setRemoveImage(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("error"));
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleRemoveImage() {
    setImagePreview(null);
    setImageData("");
    setRemoveImage(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <form action={formAction} className="space-y-4">
      {assetId ? <input type="hidden" name="assetId" value={assetId} /> : null}
      <input type="hidden" name="imageData" value={imageData} />
      <input type="hidden" name="removeImage" value={removeImage ? "true" : ""} />
      {state?.message && !state.ok ? (
        <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("overview")}</CardTitle>
              <CardDescription>{t("registerSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name" required>{t("name")}</Label>
                <Input id="name" name="name" required minLength={2} maxLength={150} defaultValue={defaults?.name} aria-invalid={Boolean(errors.name)} />
                <FieldError errors={errors.name} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="categoryId" required>{t("category")}</Label>
                  <Select
                    id="categoryId"
                    name="categoryId"
                    required
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                    aria-invalid={Boolean(errors.categoryId)}
                  >
                    <option value="" disabled>
                      Select a category
                    </option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name} ({category.prefix})
                      </option>
                    ))}
                  </Select>
                  <FieldError errors={errors.categoryId} />
                </div>
                <div>
                  <Label htmlFor="status">{t("status")}</Label>
                  <Select
                    id="status"
                    name="status"
                    defaultValue={defaults?.status ?? "AVAILABLE"}
                    disabled={mode === "edit"}
                  >
                    {ASSET_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {ts(status)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="brand">{t("brand")}</Label>
                  <Input id="brand" name="brand" maxLength={80} defaultValue={defaults?.brand} />
                </div>
                <div>
                  <Label htmlFor="model">{t("model")}</Label>
                  <Input id="model" name="model" maxLength={80} defaultValue={defaults?.model} />
                </div>
                <div>
                  <Label htmlFor="serialNumber">{t("serialNumber")}</Label>
                  <Input id="serialNumber" name="serialNumber" maxLength={120} defaultValue={defaults?.serialNumber} aria-invalid={Boolean(errors.serialNumber)} />
                  <FieldError errors={errors.serialNumber} />
                </div>
                <div>
                  <Label htmlFor="manufacturer">{t("manufacturer")}</Label>
                  <Combobox
                    id="manufacturer"
                    name="manufacturer"
                    defaultValue={defaults?.manufacturer ?? ""}
                    options={manufacturers.map((company) => ({
                      value: company.name,
                      label: company.name,
                      hint: company.focus,
                    }))}
                    placeholder={t("selectManufacturer")}
                    searchPlaceholder={t("searchManufacturers")}
                    emptyText={tc("noResults")}
                    allowCustom
                    clearable
                    customLabel={(q) => t("useCustomManufacturer", { name: q })}
                    onChange={(val) => setManufacturer(val)}
                  />
                  <FieldError errors={errors.manufacturer} />
                </div>
              </div>
              <div>
                <Label htmlFor="condition">{t("condition")}</Label>
                <Select id="condition" name="condition" defaultValue={defaults?.condition ?? "GOOD"}>
                  {ASSET_CONDITIONS.map((condition) => (
                    <option key={condition} value={condition}>
                      {tcond(condition)}
                    </option>
                  ))}
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("location")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor="wingId">{t("wing")}</Label>
                  <Select
                    id="wingId"
                    name="wingId"
                    value={wingId}
                    onChange={(event) => {
                      setWingId(event.target.value);
                      setDepartmentId("");
                      setRoomId("");
                    }}
                  >
                    <option value="">—</option>
                    {wings.map((wing) => (
                      <option key={wing.id} value={wing.id}>
                        {wing.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="departmentId">{t("department")}</Label>
                  <Select
                    id="departmentId"
                    name="departmentId"
                    value={departmentId}
                    disabled={!wingId}
                    onChange={(event) => {
                      setDepartmentId(event.target.value);
                      setRoomId("");
                    }}
                  >
                    <option value="">{wingId ? "—" : "Select a wing first"}</option>
                    {visibleDepartments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="roomId">{t("room")}</Label>
                  <Select
                    id="roomId"
                    name="roomId"
                    value={roomId}
                    disabled={!departmentId}
                    onChange={(event) => setRoomId(event.target.value)}
                  >
                    <option value="">{departmentId ? "—" : "Select a department first"}</option>
                    {visibleRooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.number} — {room.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              {mode === "create" && canAssign ? (
                <div>
                  <Label>{t("assignedEmployee")}</Label>
                  <Combobox
                    name="currentAssigneeId"
                    defaultValue={defaults?.currentAssigneeId ?? ""}
                    options={visibleEmployees.map((employee) => ({
                      value: employee.id,
                      label: `${employee.user.name} (${employee.employeeCode})`,
                      hint: employee.department.name,
                    }))}
                    placeholder={t("noAssignment")}
                    searchPlaceholder="Search employees…"
                  />
                  <p className="mt-1 text-[11px] text-muted">Assigning at registration creates a handover record awaiting acknowledgement.</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("specifications")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea name="specifications" rows={3} defaultValue={defaults?.specifications} placeholder="CPU, RAM, storage, OS, peripherals…" maxLength={5000} />
              <div>
                <Label htmlFor="description">{t("description")}</Label>
                <Textarea id="description" name="description" rows={3} defaultValue={defaults?.description} maxLength={2000} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("image")}</CardTitle>
              <CardDescription>{t("imageHint")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const dropped = event.dataTransfer.files?.[0];
                  if (dropped) void handleImagePick(dropped);
                }}
                className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-dashed border-border-strong bg-surface-muted/40"
              >
                <AssetImage
                  src={imagePreview}
                  alt={defaults?.name || t("image")}
                  categoryCode={selectedCategory?.code}
                  categoryName={selectedCategory?.name}
                  manufacturer={manufacturer || undefined}
                  variant="detail"
                  className="h-full w-full"
                />
                {processingImage ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-surface/75 backdrop-blur-xs">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </div>
                ) : null}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(event) => void handleImagePick(event.target.files?.[0])}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={processingImage || pending}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1"
                >
                  {imagePreview ? <Upload className="size-3.5" /> : <ImagePlus className="size-3.5" />}
                  {imagePreview ? t("changeImage") : t("uploadImage")}
                </Button>
                {imagePreview ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={processingImage || pending}
                    onClick={handleRemoveImage}
                    className="text-critical hover:text-critical"
                  >
                    <Trash2 className="size-3.5" /> {t("removeImage")}
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("financial")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="purchaseDate">{t("purchaseDate")}</Label>
                <Input id="purchaseDate" name="purchaseDate" type="date" defaultValue={defaults?.purchaseDate} />
                <FieldError errors={errors.purchaseDate} />
              </div>
              <div className="grid grid-cols-[1fr_80px] gap-2">
                <div>
                  <Label htmlFor="purchasePrice">{t("purchasePrice")}</Label>
                  <Input id="purchasePrice" name="purchasePrice" type="number" min="0" step="0.01" defaultValue={defaults?.purchasePrice} />
                </div>
                <div>
                  <Label htmlFor="currency">{t("currency")}</Label>
                  <Input id="currency" name="currency" defaultValue={defaults?.currency ?? "BDT"} maxLength={3} />
                </div>
              </div>
              <div>
                <Label htmlFor="warrantyStart">{t("warrantyStart")}</Label>
                <Input id="warrantyStart" name="warrantyStart" type="date" defaultValue={defaults?.warrantyStart} />
              </div>
              <div>
                <Label htmlFor="warrantyEnd">{t("warrantyEnd")}</Label>
                <Input id="warrantyEnd" name="warrantyEnd" type="date" defaultValue={defaults?.warrantyEnd} />
              </div>
              <div>
                <Label htmlFor="supplier">{t("supplier")}</Label>
                <Combobox
                  id="supplier"
                  name="supplier"
                  defaultValue={defaults?.supplier ?? ""}
                  options={suppliers.map((vendor) => ({
                    value: vendor.name,
                    label: vendor.name,
                    hint: vendor.focus,
                  }))}
                  placeholder={t("selectSupplier")}
                  searchPlaceholder={t("searchSuppliers")}
                  emptyText={tc("noResults")}
                  allowCustom
                  clearable
                  customLabel={(q) => t("useCustomSupplier", { name: q })}
                />
                <FieldError errors={errors.supplier} />
              </div>
              <div>
                <Label htmlFor="invoiceNumber">{t("invoiceNumber")}</Label>
                <Input id="invoiceNumber" name="invoiceNumber" maxLength={80} defaultValue={defaults?.invoiceNumber} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Network</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="ipAddress">{t("ipAddress")}</Label>
                <Input id="ipAddress" name="ipAddress" defaultValue={defaults?.ipAddress} placeholder="10.10.20.15" />
                <FieldError errors={errors.ipAddress} />
              </div>
              <div>
                <Label htmlFor="macAddress">{t("macAddress")}</Label>
                <Input id="macAddress" name="macAddress" defaultValue={defaults?.macAddress} placeholder="AA:BB:CC:DD:EE:FF" />
                <FieldError errors={errors.macAddress} />
              </div>
            </CardContent>
          </Card>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending || processingImage}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {pending ? tc("saving") : mode === "create" ? t("newAsset") : tc("saveChanges")}
          </Button>
        </div>
      </div>
    </form>
  );
}
