import { useState, useRef } from 'react';
import api from '../utils/api';
import { toast } from 'react-toastify';
import { FiUploadCloud, FiX, FiFile, FiImage, FiLoader } from 'react-icons/fi';
import './FileUpload.css';

const FileUpload = ({ ticketId, onUploadComplete }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleFiles = (newFiles) => {
    const valid = Array.from(newFiles).filter(f => {
      if (f.size > 10 * 1024 * 1024) { toast.error(`${f.name} exceeds 10MB`); return false; }
      return true;
    });
    setFiles(prev => [...prev, ...valid].slice(0, 5));
  };

  const handleUpload = async () => {
    if (!files.length) return;
    setUploading(true);
    try {
      const formData = new FormData();
      files.forEach(f => formData.append('files', f));
      const res = await api.post(`/tickets/${ticketId}/attachments`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(`${res.data.length} file(s) uploaded`);
      setFiles([]);
      onUploadComplete?.(res.data);
    } catch (err) { toast.error(err.response?.data?.message || 'Upload failed'); }
    finally { setUploading(false); }
  };

  const formatSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b/1024).toFixed(1) + ' KB' : (b/1048576).toFixed(1) + ' MB';

  return (
    <div className="file-upload">
      <div className={`file-drop-zone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => fileInputRef.current?.click()}>
        <FiUploadCloud size={28} />
        <p>Drag & drop files or <span className="file-browse">browse</span></p>
        <small>Max 10MB per file, up to 5 files</small>
        <input ref={fileInputRef} type="file" multiple onChange={e => handleFiles(e.target.files)} style={{ display: 'none' }} />
      </div>
      {files.length > 0 && (
        <div className="file-list">
          {files.map((file, i) => (
            <div key={i} className="file-item">
              {file.type.startsWith('image/') ? <FiImage size={16} /> : <FiFile size={16} />}
              <span className="file-name">{file.name}</span>
              <span className="file-size">{formatSize(file.size)}</span>
              <button className="file-remove" onClick={() => setFiles(prev => prev.filter((_, idx) => idx !== i))}><FiX size={14} /></button>
            </div>
          ))}
          <button className="file-upload-btn" onClick={handleUpload} disabled={uploading}>
            {uploading ? <><FiLoader className="spin" size={14} /> Uploading...</> : `Upload ${files.length} file(s)`}
          </button>
        </div>
      )}
    </div>
  );
};

export default FileUpload;
