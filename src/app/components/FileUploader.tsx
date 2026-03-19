import { useCallback, type MouseEvent } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, File, X } from 'lucide-react';
import { Button } from './ui/button';

interface FileUploaderProps {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  accept?: Record<string, string[]>;
  maxFiles?: number;
}

export function FileUploader({
  file,
  onFileSelect,
  accept,
  maxFiles = 1,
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
        <div className="border-2 border-slate-200 rounded-lg p-4 bg-slate-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded">
                <File className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {(file.size / 1024).toFixed(2)} KB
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
            border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
            ${isDragActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
            }
          `}
        >
          <input {...getInputProps()} />
          <Upload className={`w-10 h-10 mx-auto mb-3 ${isDragActive ? 'text-blue-500' : 'text-slate-400'}`} />
          {isDragActive ? (
            <p className="text-sm text-blue-600 font-medium">
              Отпустите файл для загрузки
            </p>
          ) : (
            <>
              <p className="text-sm text-slate-600 mb-1">
                Перетащите файл сюда или нажмите для выбора
              </p>
              <p className="text-xs text-slate-500">
                Поддерживаются форматы .docx и .pdf
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
