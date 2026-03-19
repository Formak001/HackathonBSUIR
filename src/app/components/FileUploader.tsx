import { useCallback, type MouseEvent } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, File, X } from 'lucide-react';
import { Button } from './ui/button';

interface FileUploaderProps {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  accept?: Record<string, string[]>;
  maxFiles?: number;
  compact?: boolean;
}

export function FileUploader({
  file,
  onFileSelect,
  accept,
  maxFiles = 1,
  compact = false,
}: FileUploaderProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    }
  }, [onFileSelect]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxFiles,
  });

  const handleRemove = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onFileSelect(null);
  };

  return (
    <div>
      {file ? (
        <div
          className={`bg-slate-50 ${
            compact ? 'rounded-xl border border-slate-200 p-3' : 'rounded-lg border-2 border-slate-200 p-4'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`rounded ${compact ? 'bg-blue-50 p-1.5' : 'bg-blue-100 p-2'}`}>
                <File className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-blue-600`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {file.name}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`
            cursor-pointer border-dashed text-center transition-colors
            ${compact ? 'rounded-xl border p-5' : 'rounded-lg border-2 p-8'}
            ${isDragActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
            }
          `}
        >
          <input {...getInputProps()} />
          <Upload
            className={`mx-auto ${compact ? 'mb-2 h-8 w-8' : 'mb-3 h-10 w-10'} ${
              isDragActive ? 'text-blue-500' : 'text-slate-400'
            }`}
          />
          {isDragActive ? (
            <p className="text-sm text-blue-600 font-medium">
              Отпустите файл для загрузки
            </p>
          ) : (
            <p className="text-sm font-medium text-slate-700">Выбрать файл</p>
          )}
        </div>
      )}
    </div>
  );
}
