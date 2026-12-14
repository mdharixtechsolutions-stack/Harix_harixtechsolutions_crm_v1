import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { authService } from '../../services/authService';
import { 
  Camera, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  UserCheck, 
  Navigation,
  Info,
  LogOut,
  X,
  Upload,
  Smartphone,
  Check
} from 'lucide-react';

const EMPTY_GPS_LOCATION = {
  latitude: null,
  longitude: null,
  accuracy: null,
  address: '',
  isDefault: false
};
const MAX_PUNCH_GPS_ACCURACY_METERS = 55000;
const MAX_SELFIE_FILE_SIZE = 20 * 1024 * 1024;

const compressAttendancePhoto = file => new Promise((resolve, reject) => {
  const imageUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(imageUrl);
    const scale = Math.min(1, 960 / image.width, 960 / image.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return reject(new Error('This browser could not prepare the selected image.'));
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) return reject(new Error('The selected image could not be compressed.'));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The selected image could not be read.'));
      reader.readAsDataURL(blob);
    }, 'image/jpeg', 0.78);
  };
  image.onerror = () => {
    URL.revokeObjectURL(imageUrl);
    reject(new Error('Please choose a valid image file.'));
  };
  image.src = imageUrl;
});

const localDateString = (date) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

export const AttendancePunchModal = ({ isOpen, onClose, onPunchSuccess, isMandatory = false }) => {
  const { 
    currentUser = {}, 
    markAttendanceRecord, 
    showToast, 
    logout, 
    hasCheckedInToday,
    navigateTo,
    setActiveTab 
  } = useApp();

  const [stream, setStream] = useState(null);
  const [capturedSelfie, setCapturedSelfie] = useState(null);
  const [capturedSelfieSource, setCapturedSelfieSource] = useState('');
  const [isImageProcessing, setIsImageProcessing] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [isCameraLoading, setIsCameraLoading] = useState(false);
  const [isCheckingDailyAttendance, setIsCheckingDailyAttendance] = useState(false);

  // Geo-location state
  const [geoCoords, setGeoCoords] = useState({
    latitude: EMPTY_GPS_LOCATION.latitude,
    longitude: EMPTY_GPS_LOCATION.longitude,
    accuracy: EMPTY_GPS_LOCATION.accuracy,
    address: EMPTY_GPS_LOCATION.address,
    isDefault: true,
    fetching: true,
    error: null
  });

  const [currentTime, setCurrentTime] = useState(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const clockParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(currentTime);
  const indiaMinutes = Number(clockParts.find(part => part.type === 'hour')?.value || 0) * 60 + Number(clockParts.find(part => part.type === 'minute')?.value || 0);
  const punchWindowClosed = indiaMinutes >= 18 * 60;

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // Digital clock update
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Geolocation helper
  const fetchLocation = () => {
    setGeoCoords(prev => ({ ...prev, fetching: true, error: null }));

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = Number(position.coords.latitude.toFixed(7));
          const lng = Number(position.coords.longitude.toFixed(7));
          const accuracy = Math.round(position.coords.accuracy || 12);
          setGeoCoords({
            latitude: lat,
            longitude: lng,
            accuracy,
            address: 'Live device GPS location',
            isDefault: false,
            fetching: false,
            error: null
          });
        },
        (err) => {
          setGeoCoords({
            ...EMPTY_GPS_LOCATION,
            fetching: false,
            error: err.code === 1
              ? 'Location permission was denied. Allow location access in your browser and refresh GPS.'
              : 'Could not get a GPS fix. Move to an area with a clearer signal and refresh GPS.'
          });
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
      );
    } else {
      setGeoCoords({
        ...EMPTY_GPS_LOCATION,
        fetching: false,
        error: 'Geolocation is not supported by this browser.'
      });
    }
  };

  useEffect(() => {
    if (isOpen) fetchLocation();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || hasCheckedInToday || !currentUser?.id) {
      setIsCheckingDailyAttendance(false);
      return undefined;
    }
    let active = true;
    setIsCheckingDailyAttendance(true);
    authService.checkDailyPunchStatus(currentUser.id, localDateString(new Date()))
      .then(result => {
        if (!active || !result?.success || !result.record) return;
        const latestSession = Array.isArray(result.record.sessions) ? result.record.sessions.at(-1) : null;
        const hasActiveSession = result.hasActivePunch ?? result.hasPunched ?? Boolean(
          latestSession ? !latestSession.clockOut && !latestSession.clockOutAt : !result.record.clockOut && !result.record.clockOutAt
        );
        const isFinalizedNonWorkingDay = ['Absent', 'On Leave'].includes(result.record.status);
        if (!hasActiveSession && !isFinalizedNonWorkingDay) return;
        markAttendanceRecord(result.record);
        showToast?.({
          title: hasActiveSession ? 'You are already punched in' : 'Attendance is finalized',
          message: hasActiveSession
            ? `Your current session started at ${latestSession?.clockIn || result.record.clockIn}. Punch out before starting another session.`
            : `Today's attendance is finalized as ${result.record.status}.`,
          type: 'info'
        });
        onClose?.();
        navigateTo?.('dashboard');
      })
      .finally(() => { if (active) setIsCheckingDailyAttendance(false); });
    return () => { active = false; };
  }, [isOpen, hasCheckedInToday, currentUser?.id]);

  // Request camera access only after an explicit user action.
  const startWebcam = async () => {
    setIsCameraLoading(true);
    setCameraError(null);

    // Stop existing stream if any
    if (stream) {
      try {
        stream.getTracks().forEach(track => track.stop());
      } catch (e) {}
      setStream(null);
    }

    try {
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API requires HTTPS or localhost');
      }

      const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user'
          },
          audio: false
        });

      setStream(cameraStream);
      setIsCameraActive(true);
    } catch (err) {
      console.error('Camera access error:', err);
      setIsCameraActive(false);
      setCameraError('Camera access requires HTTPS or localhost. If opening via IP, please enable "Insecure origins treated as secure" in chrome://flags or test on http://localhost:3000');
    } finally {
      setIsCameraLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen && stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
      setIsCameraActive(false);
    }
  }, [isOpen, stream]);

  useEffect(() => {
    if (isCameraActive && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(err => console.error('Camera playback error:', err));
    }
  }, [isCameraActive, stream]);

  useEffect(() => () => {
    stream?.getTracks().forEach(track => track.stop());
  }, [stream]);

  // Capture Live Snapshot from Video Stream
  const handleCaptureSnapshot = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      // Mirror horizontal flip if user-facing
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      setCapturedSelfie(dataUrl);
      setCapturedSelfieSource('camera');

      // Stop camera stream tracks after snapshot
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
        setStream(null);
        setIsCameraActive(false);
      }
    }
  };

  // Upload selfie from device file / mobile camera (<input type='file' accept='image/*' capture='user'>)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!file.type.startsWith('image/')) {
      showToast?.({ title: 'Choose an image file', message: 'Upload a JPG, PNG, or WebP image for attendance.', type: 'error' });
      return;
    }
    if (file.size > MAX_SELFIE_FILE_SIZE) {
      showToast?.({ title: 'Image is too large', message: 'Choose an image smaller than 20 MB.', type: 'error' });
      return;
    }

    setIsImageProcessing(true);
    try {
      const dataUrl = await compressAttendancePhoto(file);
      setCapturedSelfie(dataUrl);
      setCapturedSelfieSource('upload');
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setStream(null);
        setIsCameraActive(false);
      }
      showToast?.({ title: 'Punch photo ready', message: 'This photo will be saved with your attendance record when you confirm punch-in.', type: 'success' });
    } catch (error) {
      showToast?.({ title: 'Photo upload failed', message: error?.message || 'Could not prepare the selected image.', type: 'error' });
    } finally {
      setIsImageProcessing(false);
    }
  };

  // Enhanced Simulate Verified Biometric Selfie button
  const handleSimulateSelfie = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');

    // Gradient Background
    const grad = ctx.createLinearGradient(0, 0, 480, 480);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e3a8a');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 480);

    // Decorative biometric scanner lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 40; i < 480; i += 40) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(480, i);
      ctx.stroke();
    }

    // Avatar Circle Frame
    ctx.fillStyle = '#1e40af';
    ctx.beginPath();
    ctx.arc(240, 180, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Biometric Head Silhouette
    ctx.fillStyle = '#93c5fd';
    ctx.beginPath();
    ctx.arc(240, 150, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(240, 230, 65, 45, 0, Math.PI, 0);
    ctx.fill();

    // Clearly label the generated image as a demo preview.
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.roundRect(80, 310, 320, 38, 12);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEMO SELFIE PREVIEW', 240, 335);

    // Employee Name & Code
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(currentUser?.name || 'Authorized Staff Member', 240, 380);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${currentUser?.designation || 'Staff'} • ${currentUser?.role || 'Admin'} Role`, 240, 402);

    // Timestamp & Geocode stamp
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText(`PUNCH-IN: ${new Date().toLocaleTimeString()} • GPS: ${geoCoords.latitude}, ${geoCoords.longitude}`, 240, 435);

    const generatedUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedSelfie(generatedUrl);
    setCapturedSelfieSource('demo');

    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      setStream(null);
      setIsCameraActive(false);
    }
  };

  const handleRetake = () => {
    setCapturedSelfie(null);
    setCapturedSelfieSource('');
    startWebcam();
  };

  const handleConfirmPunchIn = async () => {
    if (!capturedSelfie) {
      alert('Please capture a live selfie or upload an attendance photo before checking in.');
      return;
    }

    if (geoCoords.fetching || !Number.isFinite(geoCoords.latitude) || !Number.isFinite(geoCoords.longitude) || geoCoords.accuracy > MAX_PUNCH_GPS_ACCURACY_METERS) {
      alert(`A live GPS location with accuracy within ${MAX_PUNCH_GPS_ACCURACY_METERS} meters is required. Refresh GPS and try again.`);
      return;
    }
    if (hasCheckedInToday) {
      alert('Attendance is already recorded for today.');
      return;
    }
    if (punchWindowClosed) {
      alert('Punch-in is closed after 6:00 PM. Today will be marked Absent or On Leave automatically.');
      return;
    }

    setIsSubmitting(true);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    const todayStr = localDateString(now);

    const punchParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const punchMinutes = Number(punchParts.find(part => part.type === 'hour')?.value || 0) * 60 + Number(punchParts.find(part => part.type === 'minute')?.value || 0);
    const isLate = punchMinutes >= 10 * 60 + 30 && punchMinutes < 13 * 60;

    const recordPayload = {
      employeeId: currentUser?.id || currentUser?.empCode || 'emp-101',
      employeeName: currentUser?.name || 'Staff Member',
      date: todayStr,
      clockIn: timeStr,
      clockOut: '',
      status: punchMinutes >= 13 * 60 ? 'Half Day' : isLate ? 'Late' : 'Present',
      workHours: 0,
      clockInAt: now.toISOString(),
      selfieUrl: capturedSelfie,
      selfieSource: capturedSelfieSource,
      latitude: geoCoords.latitude,
      longitude: geoCoords.longitude,
      locationAddress: geoCoords.address,
      locationAccuracy: geoCoords.accuracy,
      isLate,
      isDefaultLocation: false,
      verifiedAt: now.toISOString()
    };

    const saveResult = await authService.submitPunchAttendance(recordPayload);
    if (!saveResult?.success) {
      setIsSubmitting(false);
      showToast?.({
        title: 'Punch-in was not saved',
        message: saveResult?.message || 'Could not save attendance. Check your connection and try again.',
        type: 'error'
      });
      return;
    }

    // Update the UI after the server confirms the unique daily record was saved.
    markAttendanceRecord(saveResult.record || recordPayload);

    if (showToast) {
      showToast({
        title: `Attendance Confirmed: Welcome, ${currentUser?.name || 'Colleague'}!`,
        message: `Punched in at ${timeStr} • GPS accuracy ±${geoCoords.accuracy}m • ${isLate ? 'Late Mark Logged' : 'On-Time Attendance'}`,
        type: 'success',
        duration: 5000
      });
    }

    setIsSubmitting(false);

    // Redirect to Dashboard
    if (navigateTo) {
      navigateTo('dashboard');
    } else if (setActiveTab) {
      setActiveTab('dashboard');
    }

    if (onPunchSuccess) onPunchSuccess();
    if (onClose) onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 z-50 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="bg-[#155da8] border-b border-orange-400 text-white px-5 sm:px-6 py-4 flex items-center justify-between">
          <div className="min-w-0">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-100">
                  {isMandatory ? 'Mandatory Check-In' : 'Attendance Entry'}
                </span>
                <span className="text-[10px] text-blue-100/80">
                  {currentUser?.role || 'Staff'} Role
                </span>
              </div>
              <h3 className="font-semibold text-base mt-1">Daily Biometric & Geo-Selfie Check-In</h3>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center space-x-1.5 bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs px-3 py-2 rounded-lg transition"
              title="Sign out or switch employee"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>

            {(!isMandatory || hasCheckedInToday) && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-white/70 hover:text-white p-1.5 hover:bg-white/10 rounded-xl transition"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* Employee & Time Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <img 
                src={currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} 
                alt={currentUser?.name}
                className="w-10 h-10 rounded-full object-cover border-2 border-blue-500/50 shadow-xs" 
              />
              <div>
                <h4 className="font-bold text-sm text-slate-900">{currentUser?.name || 'Administrator'}</h4>
                <p className="text-slate-500 text-[11px]">
                  {currentUser?.designation || 'Staff'} • {currentUser?.department || 'Operations'}
                </p>
              </div>
            </div>

            <div className="text-right sm:text-right bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Live Timestamp</span>
              <span className="font-mono text-sm font-extrabold text-blue-900 block">
                {currentTime.toLocaleTimeString()}
              </span>
              <span className="text-[10px] text-slate-500">
                {currentTime.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>

          {/* Camera / Selfie Viewfinder */}
          <div className="space-y-2">
            <label className="font-bold text-slate-800 flex items-center justify-between">
              <span className="flex items-center space-x-1.5">
                <Camera className="w-3.5 h-3.5 text-blue-600" />
                <span>Step 1: Attendance Selfie</span>
              </span>
              {capturedSelfie && (
                <span className="text-emerald-600 font-semibold flex items-center space-x-1 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Photo Ready</span>
                </span>
              )}
            </label>

            <div className="relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center border border-slate-300">
              {capturedSelfie ? (
                <div className="relative w-full h-full flex flex-col items-center justify-center">
                  <img 
                    src={capturedSelfie} 
                    alt="Captured Selfie" 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3 bg-emerald-600 text-white font-bold text-[10px] px-2.5 py-1 rounded-full shadow-md flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{capturedSelfieSource === 'upload' ? 'Uploaded Photo Ready' : capturedSelfieSource === 'demo' ? 'Demo Photo' : 'Live Snapshot Captured'}</span>
                  </div>
                  {/* GPS Coordinates Stamped Directly Below / On Photo */}
                  <div className="absolute bottom-2 left-2 right-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] px-3 py-1.5 rounded-xl border border-white/20 flex items-center justify-between">
                    <span className="flex items-center space-x-1">
                      <MapPin className="w-3 h-3 text-emerald-400" />
                      <span className="font-mono">GPS: {geoCoords.latitude}° N, {geoCoords.longitude}° E</span>
                    </span>
                    <span className="font-mono text-slate-300">Accuracy: {geoCoords.accuracy}m</span>
                  </div>
                </div>
              ) : isCameraActive ? (
                <>
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted
                    className="w-full h-full object-cover transform -scale-x-100"
                  />
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full border border-dashed border-blue-300/80 flex items-center justify-center">
                      <span className="text-[10px] text-white/80 bg-slate-900/60 px-2 py-0.5 rounded-full">
                        Position face inside circle
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center p-6 space-y-2 text-slate-300 max-w-sm">
                  <Camera className="w-10 h-10 mx-auto text-slate-500" />
                  <p className="text-xs font-medium">
                    {isCameraLoading ? 'Accessing live camera stream...' : (cameraError || 'Camera stream paused or unavailable.')}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Enable camera access or use your device camera. Demo selfie is available for testing.
                  </p>
                </div>
              )}

              <canvas ref={canvasRef} className="hidden" />
            </div>

            {/* Hidden native mobile camera & file input */}
            <input 
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* Camera Action Buttons with Robust Fallbacks */}
            <div className="pt-1">
              {!capturedSelfie ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Primary Take Live Snapshot if active */}
                    {isCameraActive ? (
                      <button
                        type="button"
                        onClick={handleCaptureSnapshot}
                        className="py-2.5 bg-[#155da8] hover:bg-[#104b89] text-white font-semibold rounded-lg transition flex items-center justify-center space-x-1.5"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Take Live Selfie</span>
                      </button>
                    ) : (
                      /* Clean Retry Button when permission blocked */
                      <button
                        type="button"
                        onClick={startWebcam}
                        disabled={isCameraLoading}
                        className="py-2.5 bg-white hover:bg-blue-50 text-[#155da8] border border-blue-200 font-semibold rounded-lg transition flex items-center justify-center space-x-1.5 text-xs"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isCameraLoading ? 'animate-spin' : ''}`} />
                        <span>{isCameraLoading ? 'Starting camera...' : 'Allow camera access'}</span>
                      </button>
                    )}

                    {/* Prominent Native Live Camera Capture Trigger */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImageProcessing}
                      className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg transition flex items-center justify-center space-x-1.5 text-xs"
                    >
                      <Smartphone className="w-4 h-4 text-[#155da8]" />
                      <span>{isImageProcessing ? 'Preparing photo...' : 'Upload / take photo'}</span>
                    </button>
                  </div>

                  {/* Immediate Simulate Verified Selfie Button */}
                  <button
                    type="button"
                    onClick={handleSimulateSelfie}
                    disabled={isImageProcessing}
                    className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-medium rounded-lg transition text-xs"
                  >
                    <span>Use demo selfie</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center space-x-1.5 text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retake / Change Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center space-x-1.5 text-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Different</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Geolocation Information */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                <span>Step 2: Live Punch-In Location</span>
              </label>

              <button
                type="button"
                onClick={fetchLocation}
                disabled={geoCoords.fetching}
                className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold flex items-center space-x-1 px-2 py-0.5 rounded-lg hover:bg-blue-50 transition"
              >
                <RefreshCw className={`w-3 h-3 ${geoCoords.fetching ? 'animate-spin' : ''}`} />
                <span>Refresh GPS</span>
              </button>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold uppercase text-emerald-900">Current device location:</span>
                    {geoCoords.latitude !== null ? (
                      <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px] px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{geoCoords.accuracy <= 100 ? 'Live GPS · high accuracy' : geoCoords.accuracy <= MAX_PUNCH_GPS_ACCURACY_METERS ? 'Live GPS · moderate accuracy' : 'GPS signal too weak'}</span>
                      </span>
                    ) : <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Waiting for live GPS</span>}
                  </div>
                  <p className="font-semibold text-xs text-slate-900">{geoCoords.address || geoCoords.error || 'Getting your current location…'}</p>
                </div>
                {geoCoords.latitude !== null && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${geoCoords.latitude},${geoCoords.longitude}`} target="_blank" rel="noreferrer" aria-label="Open captured punch-in location in Google Maps" title="Open captured punch-in location in Google Maps" className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700">
                  <Navigation className="w-4 h-4" />
                  <span>View on map</span>
                </a>)}
              </div>

              {/* Real-Time Detected Coordinates Display */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-200/60 font-mono text-[11px]">
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Detected Latitude</span>
                  <strong className="text-emerald-900 text-xs">Lat: {geoCoords.latitude ?? '—'}</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Detected Longitude</span>
                  <strong className="text-emerald-900 text-xs">Long: {geoCoords.longitude ?? '—'}</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Signal Accuracy</span>
                  <span className="text-slate-700 font-semibold">{geoCoords.accuracy == null ? '—' : `±${geoCoords.accuracy} meters`}</span>
                </div>
              </div>

              {geoCoords.error && (
                <div className="text-[10px] text-amber-700 bg-amber-50 p-2 rounded-xl border border-amber-200 flex items-center space-x-1.5">
                  <Info className="w-3.5 h-3.5 flex-shrink-0 text-amber-600" />
                  <span>{geoCoords.error}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer & Confirm Action */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            <span>Attendance entry saves to HRMS after the selfie and live GPS checks pass.</span>
          </div>

          <button
            type="button"
            onClick={handleConfirmPunchIn}
            disabled={!capturedSelfie || isImageProcessing || isSubmitting || isCheckingDailyAttendance || geoCoords.fetching || !Number.isFinite(geoCoords.latitude) || !Number.isFinite(geoCoords.longitude) || geoCoords.accuracy > MAX_PUNCH_GPS_ACCURACY_METERS || hasCheckedInToday || punchWindowClosed}
            className={`w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-xs text-white shadow-md transition flex items-center justify-center space-x-2 ${
              capturedSelfie && !isSubmitting
                ? 'bg-[#155da8] hover:bg-[#104b89] shadow-blue-900/15 cursor-pointer active:scale-[0.99]'
                : 'bg-slate-400 cursor-not-allowed opacity-60'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>{isSubmitting ? 'Recording & Verifying...' : 'Confirm & Punch In'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendancePunchModal;
