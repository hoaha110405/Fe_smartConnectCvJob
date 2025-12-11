
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Edit3, ArrowLeft } from 'lucide-react';
import ProfileForm from '../components/profile/ProfileForm';
import BdfUploadParser from '../components/profile/BdfUploadParser';
import { JobRequirement, UserCV, CreateCvDto } from '../types';
import { useAuth } from '../contexts/AuthContext';

// Local safe clone to ensure localStorage writes don't crash on cycles
const safeDeepClone = (obj: any, seen = new WeakSet()): any => {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj);
  
  if (seen.has(obj)) return undefined;
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj.map(v => safeDeepClone(v, seen)).filter(v => v !== undefined);
  }

  const res: any = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = safeDeepClone(obj[key], seen);
      if (val !== undefined) res[key] = val;
    }
  }
  return res;
};

const CreateProfile: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  
  const type = searchParams.get('type');
  const isCandidateMode = type === 'cv';
  
  const [activeTab, setActiveTab] = useState<'manual' | 'upload'>('manual');
  const [prefilledData, setPrefilledData] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Set default user data if available
  React.useEffect(() => {
    if (isCandidateMode && user && !prefilledData) {
      setPrefilledData({
        userId: user.id,
        fullname: user.name,
        email: user.email,
        phone: user.phone,
        location: { city: user.preferredLocation },
        skills: user.skills?.map(s => ({ name: s, level: 'Intermediate', years: 1 }))
      });
    }
  }, [user, isCandidateMode, prefilledData]);

  const handleParseComplete = (data: any) => {
    if (isCandidateMode) {
      setPrefilledData({
        ...prefilledData,
        headline: data.title,
        skills: data.skills ? data.skills.split(',').map((s: string) => ({ name: s.trim(), level: 'Intermediate', years: 1 })) : [],
        location: { city: data.location || '' },
        summary: data.rawText ? data.rawText.slice(0, 200) + '...' : ''
      });
    } else {
      setPrefilledData({
        title: data.title,
        skills: data.skills,
        experienceLevel: data.experienceLevel,
        location: data.location,
        criteria: `- ${data.skills.split(', ').join('\n- ')}`
      });
    }
    setActiveTab('manual');
  };

  const handleFormSubmit = async (formData: any) => {
    setIsSubmitting(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    
    if (isCandidateMode) {
        // --- CANDIDATE FLOW (CreateCvDto) ---
        // formData is already valid CreateCvDto from ProfileForm
        const dto = formData as CreateCvDto;
        const newCvId = `cv_${Date.now()}`;
        
        // Correctly handle skills array from DTO
        // Check if skills is array (from new form) or string (from fallback)
        let simpleSkills: string[] = [];
        if (Array.isArray(dto.skills)) {
           simpleSkills = dto.skills.map(s => s.name).filter(Boolean);
        } else if (typeof dto.skills === 'string') {
           simpleSkills = (dto.skills as string).split(',').map(s => s.trim()).filter(Boolean);
        }
        
        const newCv: UserCV = {
            id: newCvId,
            name: dto.fullname || "Hồ sơ mới",
            title: dto.headline || dto.targetRole || "Chưa có tiêu đề",
            skills: simpleSkills,
            experienceLevel: dto.experiences?.[0]?.title ? "Senior" : "Junior", // Simple heuristic
            location: dto.location?.city || "Vietnam",
            lastUpdated: "Vừa xong",
            ownerId: user?.id || "user_123",
            details: dto // Store full details for editing later
        };

        // Save to localStorage for demo persistence
        try {
            const existingStr = localStorage.getItem('demo_cvs');
            const existing = existingStr ? JSON.parse(existingStr) : [];
            
            // Clean payload before saving to storage
            const safeCv = safeDeepClone(newCv);
            localStorage.setItem('demo_cvs', JSON.stringify([safeCv, ...existing]));
        } catch (e) {
            console.error("Failed to save CV to local storage", e);
        }

        // Navigate after short delay to allow toast to show
        setTimeout(() => {
           navigate(`/jobs?cv=${newCvId}`);
        }, 1000);

    } else {
        // --- RECRUITER FLOW (Simple Form) ---
        const newReqId = `req_${Date.now()}`;
        
        // Process criteria
        let criteriaList = formData.criteria
          ? formData.criteria.split('\n').map((s: string) => s.replace(/^- /, '').trim()).filter(Boolean)
          : [];

        // Add salary to criteria list if present
        if (formData.salaryRange && formData.salaryRange.trim()) {
             const salaryStr = formData.salaryRange.toLowerCase().startsWith('lương') 
               ? formData.salaryRange 
               : `Lương ${formData.salaryRange}`;
             criteriaList = [salaryStr, ...criteriaList];
        }

        const newReq: JobRequirement = {
            id: newReqId,
            title: formData.title,
            skills: typeof formData.skills === 'string' 
              ? formData.skills.split(',').map((s: string) => s.trim()).filter(Boolean) 
              : [],
            experienceLevel: formData.experienceLevel,
            location: formData.location,
            openPositions: 1,
            createdAt: 'Vừa xong',
            iconType: 'Code', 
            color: 'bg-blue-500', 
            criteriaList: criteriaList,
            ownerId: user?.id || "user_123" 
        };
        
        try {
            const existingStr = localStorage.getItem('demo_requirements');
            const existing = existingStr ? JSON.parse(existingStr) : [];
            localStorage.setItem('demo_requirements', JSON.stringify([newReq, ...existing]));
        } catch (e) {
            console.error("Failed to save requirement to local storage", e);
        }
        
        navigate(`/candidates?req=${newReqId}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FC] py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button 
            onClick={() => navigate(-1)} 
            className="flex items-center text-gray-500 hover:text-[#0A65CC] transition-colors mb-4 text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Quay lại
          </button>
          <h1 className="text-3xl font-bold text-gray-900">
            {isCandidateMode ? "Tạo hồ sơ ứng viên mới" : "Tạo yêu cầu tuyển dụng mới"}
          </h1>
          <p className="text-gray-500 mt-2">
            {isCandidateMode 
              ? "Cập nhật thông tin để chúng tôi giúp bạn tìm kiếm công việc phù hợp nhất." 
              : "Thiết lập tiêu chí để tìm kiếm ứng viên phù hợp nhất cho doanh nghiệp của bạn."}
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 overflow-hidden">
          
          {/* Tabs */}
          <div className="flex border-b border-gray-100">
            <button
              onClick={() => setActiveTab('manual')}
              className={`flex-1 py-5 text-center font-semibold text-sm flex items-center justify-center gap-2 transition-colors relative
                ${activeTab === 'manual' ? 'text-[#0A65CC] bg-blue-50/30' : 'text-gray-500 hover:bg-gray-50'}
              `}
            >
              <Edit3 className="w-4 h-4" />
              Nhập thủ công
              {activeTab === 'manual' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0A65CC]" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('upload')}
              className={`flex-1 py-5 text-center font-semibold text-sm flex items-center justify-center gap-2 transition-colors relative
                ${activeTab === 'upload' ? 'text-[#0A65CC] bg-blue-50/30' : 'text-gray-500 hover:bg-gray-50'}
              `}
            >
              <FileText className="w-4 h-4" />
              Tải lên {isCandidateMode ? 'CV' : 'BDF / JD'}
              {activeTab === 'upload' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0A65CC]" />
              )}
            </button>
          </div>

          {/* Content Area */}
          <div className="p-8">
            {activeTab === 'manual' ? (
              <ProfileForm 
                initialData={prefilledData} 
                onSubmit={handleFormSubmit}
                isSubmitting={isSubmitting}
                mode={isCandidateMode ? 'candidate' : 'recruiter'}
              />
            ) : (
              <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="mb-6 text-center max-w-lg mx-auto">
                  <h3 className="text-lg font-bold text-gray-900 mb-2">Tự động điền từ tài liệu</h3>
                  <p className="text-gray-500 text-sm">
                    {isCandidateMode 
                      ? "Tải lên CV (PDF/Word) để hệ thống tự động trích xuất kỹ năng và kinh nghiệm của bạn."
                      : "Tải lên bản mô tả công việc (JD) hoặc hồ sơ yêu cầu (BDF) để hệ thống tự động trích xuất thông tin."}
                  </p>
                </div>
                <BdfUploadParser onParseComplete={handleParseComplete} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateProfile;
