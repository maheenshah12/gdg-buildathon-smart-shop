"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  FileImage,
  FolderOpen,
  Loader2,
  PlugZap,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { uploadBillForReview } from "@/lib/api/bill";
import { useI18n } from "@/lib/i18n/context";
import type { ApiServiceResult, BillDraftResponsePayload, BillRecord } from "@/types/api";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BillUploadCard({onExtracted}:{onExtracted:(bill:BillRecord)=>void}) {
  const { t } = useI18n();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] =
    useState<ApiServiceResult<BillDraftResponsePayload> | null>(null);

  const retryKey=useRef<string|null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const validateAndSelectFile = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      setValidationError(null);
      setUploadResult(null);

      const lowerName = file.name.toLowerCase();
      const hasValidExtension =
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".webp");

      if (!ALLOWED_MIME_TYPES.has(file.type) && !hasValidExtension) {
        setValidationError(t.bills.invalidTypeError);
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setValidationError(t.bills.fileTooLargeError);
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      const nextUrl = URL.createObjectURL(file);
      retryKey.current=crypto.randomUUID();
      setSelectedFile(file);
      setPreviewUrl(nextUrl);
    },
    [previewUrl, t.bills.fileTooLargeError, t.bills.invalidTypeError]
  );

  const handleRemoveFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setValidationError(null);
    setUploadResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    validateAndSelectFile(dropped);
  };

  const handleUploadForExtraction = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    setValidationError(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile, selectedFile.name);
      retryKey.current ??= crypto.randomUUID();
      formData.append("idempotency_key",retryKey.current);
      const result = await uploadBillForReview(formData);
      setUploadResult(result);
      if(result.ok && result.data) onExtracted(result.data.data);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UploadCloud className="h-5 w-5 text-primary" />
              <span>{t.bills.uploadTitle}</span>
            </CardTitle>
            <CardDescription className="mt-1">
              {t.bills.uploadSubtitle}
            </CardDescription>
          </div>
          <Badge variant="emerald">Reviewable draft</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {validationError ? (
          <ErrorState
            message={validationError}
            onRetry={() => setValidationError(null)}
          />
        ) : null}

        {/* Hidden file & mobile camera inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
        />

        {!selectedFile || !previewUrl ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
              isDragging
                ? "border-primary bg-accent/70"
                : "border-border bg-secondary/35 hover:border-emerald-300"
            }`}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary shadow-2xs">
              <FileImage className="h-7 w-7" />
            </div>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {t.bills.dropzonePrompt}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.bills.dropzoneHint}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                size="lg"
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderOpen className="h-4 w-4" />
                <span>{t.bills.browseFiles}</span>
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-4 w-4 text-primary" />
                <span>{t.bills.takePhoto}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-border bg-secondary/30">
              <div className="relative flex max-h-80 items-center justify-center bg-stone-950/5 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="max-h-72 w-auto rounded-xl object-contain shadow-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground" dir="ltr">
                    {selectedFile.name}
                  </p>
                  <p className="text-muted-foreground" dir="ltr">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{t.bills.replaceImage}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleRemoveFile}
                    className="text-destructive hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.bills.removeImage}</span>
                  </Button>
                </div>
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={isUploading}
              onClick={() => void handleUploadForExtraction()}
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UploadCloud className="h-4 w-4" />
              )}
              <span>
                {isUploading
                  ? t.bills.extractingLabel
                  : t.bills.extractBillButton}
              </span>
            </Button>
          </div>
        )}

        {uploadResult ? (
          <Alert
            variant={uploadResult.awaitingBackendIntegration ? "amber" : "default"}
          >
            <PlugZap className="h-4 w-4" />
            <AlertTitle>
              {uploadResult.awaitingBackendIntegration
                ? t.app.awaitingBackendBadge
                : uploadResult.ok ? "Bill draft ready for review" : "Upload failed"}
            </AlertTitle>
            <AlertDescription>
              {uploadResult.error ??
                (uploadResult.data?.message || "Review the saved draft before confirmation.")}
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
