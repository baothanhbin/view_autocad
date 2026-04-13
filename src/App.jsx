import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, File as FileIcon, Trash2, X, AlertCircle } from 'lucide-react';

// ==========================================
// CẤU HÌNH CLOUDINARY
// Đã chuyển sang lấy từ file .env (VITE_CLOUDINARY_CLOUD_NAME và VITE_CLOUDINARY_UPLOAD_PRESET)
// ==========================================
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

function App() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef(null);

  // 1. Tải danh sách file từ localStorage khi component render lần đầu
  useEffect(() => {
    const savedFiles = localStorage.getItem('autocad_files');
    if (savedFiles) {
      try {
        setFiles(JSON.parse(savedFiles));
      } catch (error) {
        console.error("Lỗi khi đọc dữ liệu localStorage:", error);
      }
    }
  }, []);

  // 2. Lưu danh sách file vào localStorage mỗi khi biến state `files` thay đổi
  useEffect(() => {
    localStorage.setItem('autocad_files', JSON.stringify(files));
  }, [files]);

  // Handle errors
  const showError = (msg) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 5000); // Ẩn thông báo sau 5 giây
  };

  // 3. Xử lý logic Upload File lên Cloudinary
  const uploadToCloudinary = (file) => {
    if (!file) return;

    // Validate định dạng file (.dwg, .dxf)
    const fileExtension = file.name.split('.').pop().toLowerCase();
    if (!['dwg', 'dxf'].includes(fileExtension)) {
      showError("Chỉ hỗ trợ upload file định dạng .dwg hoặc .dxf");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMsg("");

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    // Định dạng raw được sử dụng cho cả các định dạng file không phải hình ảnh/video chuẩn
    formData.append('resource_type', 'raw');

    // Sử dụng XMLHttpRequest thay vì Fetch API để theo dõi chính xác (%) phần trăm upload
    // (Fetch API chưa được hỗ trợ tốt việc track tiến trình upload)
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/raw/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percentComplete = Math.round((event.loaded / event.total) * 100);
        setUploadProgress(percentComplete);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          const newFile = {
            id: response.asset_id || Date.now().toString(),
            name: file.name,
            url: response.secure_url,
            uploadedAt: new Date().toISOString()
          };

          setFiles(prev => [newFile, ...prev]);
          setSelectedFile(newFile); // Tự động mở file sau khi tải xong
        } catch (err) {
          showError("Xử lý phản hồi từ máy chủ thất bại.");
        }
      } else {
        console.error("Upload Error:", xhr.responseText);
        showError(`Tải lên thất bại. Vui lòng kiểm tra lại cấu hình Cloud Name/Preset.`);
      }
      setIsUploading(false);
      setUploadProgress(0);
    };

    xhr.onerror = () => {
      showError("Lỗi kết nối mạng khi đang tải lên.");
      setIsUploading(false);
      setUploadProgress(0);
    };

    xhr.send(formData);
  };

  // 4. Quản lý sự kiện kéo thả file
  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadToCloudinary(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      uploadToCloudinary(e.target.files[0]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ""; // Reset input để có thể chọn lại cùng 1 file
    }
  };

  // 5. Tính năng hiển thị và xóa file trong Sidebar
  const deleteFile = (id, e) => {
    e.stopPropagation();
    if (window.confirm("Bạn có tin chắc muốn xóa bản vẽ này khỏi danh sách?")) {
      setFiles(prev => prev.filter(f => f.id !== id));
      if (selectedFile?.id === id) {
        setSelectedFile(null); // Đóng viewer nếu đang xem file bị xóa
      }
    }
  };

  // Format ngày giờ hiển thị
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="flex h-screen bg-neutral-50 text-slate-800 font-sans overflow-hidden">

      {/* SIDEBAR: Quản lý danh sách file */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-sm z-10">
        <div className="p-6 border-b border-slate-100 bg-white shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)]">
          <h1 className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-xl">
              <FileIcon className="w-6 h-6 text-blue-600" />
            </div>
            CAD Viewer
          </h1>
          <p className="text-sm text-slate-500 mt-2 font-medium">Bản vẽ của bạn</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {files.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-sm">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mb-3">
                <FileIcon className="w-8 h-8 opacity-40" />
              </div>
              <p className="font-medium">Chưa có dữ liệu</p>
            </div>
          ) : (
            files.map((file) => (
              <div
                key={file.id}
                onClick={() => setSelectedFile(file)}
                className={`group flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-all duration-200 border ${selectedFile?.id === file.id
                  ? 'bg-blue-50/50 border-blue-200 shadow-sm ring-1 ring-blue-100'
                  : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
                  }`}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`p-2.5 rounded-xl transition-colors ${selectedFile?.id === file.id ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500 group-hover:bg-blue-50 group-hover:text-blue-500'}`}>
                    <FileIcon className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-sm font-semibold truncate w-40 text-slate-700" title={file.name}>
                      {file.name}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {formatDate(file.uploadedAt)}
                    </span>
                  </div>
                </div>
                <button
                  onClick={(e) => deleteFile(file.id, e)}
                  className="p-2 text-slate-300 opacity-0 group-hover:opacity-100 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                  title="Xóa"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* MAIN CONTENT: Vùng Upload / Viewer */}
      <main className="flex-1 flex flex-col relative bg-slate-50">

        {/* Render thông báo lỗi */}
        {errorMsg && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl shadow-lg animate-fade-in-down">
            <AlertCircle className="w-5 h-5" />
            <span className="font-semibold text-sm">{errorMsg}</span>
          </div>
        )}

        {!selectedFile ? (
          // MÀN HÌNH PLACEHOLDER & UPLOAD FILE KHI CHƯA CHỌN BẢN VẼ
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`w-full max-w-2xl p-16 flex flex-col items-center justify-center rounded-[2rem] border-2 border-dashed transition-all duration-300 ${isDragOver
                ? 'border-blue-500 bg-blue-50/50 scale-[1.02] shadow-2xl'
                : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50 shadow-xl'
                }`}
            >
              {isUploading ? (
                <div className="w-full max-w-md flex flex-col items-center">
                  <div className="relative w-20 h-20 mb-8">
                    <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center font-bold text-blue-600 text-sm">
                      {uploadProgress}%
                    </div>
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 mb-2">Đang tải lên...</h3>
                  <p className="text-slate-500 text-sm font-medium">Vui lòng đợi trong giây lát</p>

                  {/* Progress Bar */}
                  <div className="w-full bg-slate-100 rounded-full h-3 mt-6 overflow-hidden p-0.5">
                    <div
                      className="bg-blue-600 h-full rounded-full transition-all duration-300 ease-out relative"
                      style={{ width: `${uploadProgress}%` }}
                    >
                      <div className="absolute top-0 right-0 bottom-0 left-0 bg-white/20 animate-[pulse_1s_ease-in-out_infinite]"></div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-24 h-24 bg-gradient-to-tr from-blue-100 to-indigo-50 text-blue-600 rounded-[2rem] flex items-center justify-center mb-8 shadow-inner transform rotate-3">
                    <UploadCloud className="w-10 h-10 -rotate-3" />
                  </div>
                  <h2 className="text-3xl font-black text-slate-800 mb-3 text-center tracking-tight">Kéo thả bản vẽ vào đây</h2>
                  <p className="text-slate-500 mb-10 text-center max-w-sm leading-relaxed font-medium">
                    Hỗ trợ định dạng <span className="font-bold text-blue-600 border-b border-blue-200">.dwg</span> và <span className="font-bold text-blue-600 border-b border-blue-200">.dxf</span>.
                  </p>
                  <label className="cursor-pointer group relative inline-flex items-center justify-center px-8 py-4 font-bold text-white transition-all duration-300 bg-slate-900 rounded-2xl hover:bg-black hover:scale-105 shadow-xl hover:shadow-2xl focus:outline-none focus:ring-4 focus:ring-slate-300">
                    <span className="flex items-center gap-2">
                      <UploadCloud className="w-5 h-5" />
                      Chọn từ máy tính
                    </span>
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept=".dwg,.dxf"
                      onChange={handleFileSelect}
                    />
                  </label>
                </>
              )}
            </div>

            <div className="mt-8 text-center text-slate-400 text-sm font-medium flex items-center gap-2">
              Bản vẽ được tối ưu và kết xuất bảo mật qua hệ thống thẻ ShareCAD iframe.
            </div>
          </div>
        ) : (
          // TRÌNH XEM BẢN VẼ QUA IFRAME SHARECAD
          <div className="flex-1 flex flex-col h-full bg-white relative shadow-inner">
            {/* Header Toolbar */}
            <div className="h-20 border-b border-slate-200 bg-white flex items-center justify-between px-8 shadow-sm z-10">
              <div className="flex items-center gap-4">
                <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-3 rounded-xl shadow-md">
                  <FileIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 tracking-tight">{selectedFile.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <p className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Hiển thị qua ShareCAD</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 border-l border-slate-200 pl-6 space-x-2">
                <label className="cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors rounded-xl shadow-sm">
                  <UploadCloud className="w-4 h-4" />
                  Tải thêm
                  <input
                    type="file"
                    className="hidden"
                    accept=".dwg,.dxf"
                    onChange={handleFileSelect}
                  />
                </label>
                <button
                  onClick={() => setSelectedFile(null)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors rounded-xl shadow-sm"
                >
                  <X className="w-4 h-4" />
                  Đóng
                </button>
              </div>
            </div>

            {/* Vùng Render Iframe */}
            <div className="flex-1 bg-slate-100 relative group p-4 lg:p-6 pb-0">
              {/* Thanh Loading thu gọn nếu đang tải file mới */}
              {isUploading && (
                <div className="absolute top-0 left-0 right-0 z-20 h-1 bg-slate-200">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
              )}

              <div className="w-full h-full bg-white rounded-t-2xl shadow-xl overflow-hidden border border-slate-200 border-b-0">
                <iframe
                  title={`Viewer for ${selectedFile.name}`}
                  // Sử dụng encodeURIComponent cho URL file được truyền vào
                  src={`https://sharecad.org/cadframe/load?url=${encodeURIComponent(selectedFile.url)}`}
                  className="w-full h-full border-none"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        )}
      </main>

    </div>
  );
}

export default App;
