import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Download, 
  Printer, 
  CheckCircle, 
  Building2, 
  Calendar, 
  User, 
  DollarSign, 
  ShieldCheck, 
  Mail, 
  Phone 
} from 'lucide-react';
import { Check, Pencil } from 'lucide-react';
import { 
  generateOfferLetterPDF, 
  generateAppointmentLetterPDF, 
  generateExperienceCertificatePDF 
} from '../../utils/pdfGenerator';
import { useApp } from '../../context/AppContext';
import defaultCompanyLogo from '../../../assets/logo.jpeg';
import companySignature from '../../../assets/sign.png';
import { numberToWords } from '../../utils/numberToWords';

const buildOfferLetterText = (employee = {}, settings = {}) => {
  const staffName = employee.name || 'Employee';
  const designation = employee.designation || 'Staff Member';
  const department = employee.department || 'General';
  const joiningDate = employee.dateOfJoining || employee.joinDate || 'As agreed';
  const monthlySalary = Number(employee.basicSalary || employee.salary || 0);
  const annualSalary = monthlySalary * 12;
  const companyName = settings.companyName || 'Harix Tech Solutions';
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return [
    `Place: ${settings.offerLetterPlace || 'Ramanathapuram'}\nEmail: ${settings.offerLetterEmail || 'mdharixtechsolutions@gmail.com'}`,
    `Ref: HTS/HR/OFFER/${employee.empCode || employee.employeeId || 'EMP-101'}\nDate: ${today}`,
    `To: Mr. ${staffName}`,
    `Subject: Offer of Employment - ${designation}`,
    `Dear ${staffName},`,
    `We are pleased to offer you the position of ${designation} at ${companyName}. We are delighted to welcome you to our organization and look forward to your technical expertise, dedication, and contribution to our company's growth.`,
    `You are being appointed as a ${designation} in the ${department} Department at ${companyName} on a full-time basis, effective from ${joiningDate}. Your monthly salary will be Rs. ${monthlySalary.toLocaleString('en-IN')} (${numberToWords(monthlySalary)}), equivalent to an annual salary of Rs. ${annualSalary.toLocaleString('en-IN')} (${numberToWords(annualSalary)}). You will be subject to a probation period of three months from your date of joining. Your place of work will be our office at ${settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045'}.`,
    '1. Roles and Responsibilities',
    `As a ${designation}, your responsibilities will include:\n- Developing and maintaining applications using the technologies required for your role.\n- Building responsive, user-friendly interfaces and integrating services and APIs.\n- Managing databases and backend services, and resolving technical issues.\n- Collaborating with the team to deliver projects on time and maintaining clean, documented code.`,
    '2. Probation Period',
    'You will be on a probation period of three months from your date of joining. During this period, your skills, work performance, discipline, and overall contribution will be evaluated by management. Confirmation will be communicated upon successful completion of probation.',
    '3. Working Hours and Attendance',
    'You are expected to follow the working hours, attendance procedures, weekly holidays, and leave policies established by the company. Any changes to your working schedule will be communicated by management.',
    '4. Confidentiality and Data Protection',
    'You must maintain strict confidentiality regarding company information, client details, source code, project files, database credentials, and other confidential materials during and after your employment. Do not disclose them to unauthorized persons.',
    '5. Company Policies and Professional Conduct',
    'You are expected to maintain professional conduct, punctuality, discipline, and teamwork, and to comply with company rules, policies, security guidelines, and management instructions.',
    '6. Notice Period',
    'Either party shall provide two months (60 days) written notice before termination of employment or resignation. Any waiver or adjustment, including salary in lieu of notice, is subject to mutual agreement, company policy, and applicable laws.',
    '7. Company Property',
    'All company-provided equipment, documents, access credentials, software, and other assets must be used responsibly and returned upon resignation or termination.',
    '8. Acceptance of Offer',
    'Please sign and return a copy of this offer letter as confirmation of your acceptance of the position and the terms and conditions mentioned above.',
    `We welcome you to ${companyName} and wish you a successful, productive, and rewarding career with us. We look forward to having you as part of our team.`,
    `For ${companyName.toUpperCase()}`,
    'Authorized Signatory',
    'Name: Tamilarasi Nagarajan',
    'Designation: Managing Director',
    '[[COMPANY_SIGNATURE]]',
    'EMPLOYEE ACCEPTANCE',
    `I, Mr. ${staffName}, hereby accept the offer of employment as ${designation} at ${companyName}. I have read, understood, and agree to the terms and conditions mentioned in this offer letter.`,
    `Employee Name: Mr. ${staffName}`,
    'Signature: __________________________     Date: __________________________'
  ].join('\n\n');
};

const buildAppointmentLetterText = (employee = {}, settings = {}) => {
  const name = employee.name || 'Employee';
  const code = employee.empCode || employee.employeeId || 'HTS-EMP';
  const designation = employee.designation || 'Staff Member';
  const department = employee.department || 'General';
  const company = settings.companyName || 'Harix Tech Solutions Pvt. Ltd.';
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return [
    `Ref: HTS/HR/APPT/${code}\nDate: ${today}`,
    `To: ${name} (Employee Code: ${code})\nDepartment: ${department} | Designation: ${designation}`,
    `FORMAL APPOINTMENT LETTER\nSubject: APPOINTMENT CONFIRMATION AS ${designation.toUpperCase()}`,
    `We are pleased to appoint you as ${designation} with ${company} on the following formal terms and conditions:`,
    `1. Probation Period: You will be on probation for an initial duration of three (3) calendar months from your date of joining (${employee.dateOfJoining || employee.joinDate || 'As agreed'}). Subject to your satisfactory performance and adherence to company policies, your appointment will be formally confirmed in writing.`,
    `2. Duties and Responsibilities: You will perform the responsibilities designated for ${designation} and such other duties as assigned by project team leads and executive management.`,
    '3. Screen Permissions and Security Access: You are granted authorized access to company CRM and ERP screen matrices consistent with your role profile. Misuse of client information, source code, or financial records may result in disciplinary action.',
    `4. Working Hours and Login Controls: Your scheduled working hours are from ${employee.loginFromTime || '09:30 AM'} to ${employee.loginToTime || '06:00 PM'}. You will record your daily attendance accordingly.`,
    '5. Notice Period: After confirmation, either party may terminate the employment contract by giving thirty (30) days written notice or gross salary in lieu thereof.',
    `For ${company}`,
    '[[COMPANY_SIGNATURE]]',
    'Authorized Signatory',
    'Name: Tamilarasi Nagarajan',
    'Designation: Managing Director',
    'Agreed and Accepted By:',
    `${name} (Employee Signature and Date)`
  ].join('\n\n');
};

const buildExperienceCertificateText = (employee = {}, settings = {}) => {
  const name = employee.name || 'Employee';
  const code = employee.empCode || employee.employeeId || 'HTS-EMP';
  const designation = employee.designation || 'Staff Member';
  const department = employee.department || 'General';
  const company = settings.companyName || 'Harix Tech Solutions Pvt. Ltd.';
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return [
    `Certificate Ref: HTS/EXP/2026/${code}\nDate of Issue: ${today}`,
    `This is to formally certify that ${name} (Employee Code: ${code}) has been employed with ${company} from ${employee.dateOfJoining || employee.joinDate || 'As agreed'} to the present date.`,
    `During their tenure with the company, they held the position of ${designation} within the ${department} Department.`,
    'Throughout their association with us, they demonstrated professional dedication, technical ability, and integrity. Their contributions to client implementations, enterprise solutions, and project delivery were valued.',
    'We appreciate their valuable service and wish them the very best in their future professional endeavors.',
    `For ${company}`,
    '[[COMPANY_SIGNATURE]]',
    'Authorized Signatory',
    'Name: Tamilarasi Nagarajan',
    'Designation: Managing Director',
    'Coimbatore, Tamil Nadu, India'
  ].join('\n\n');
};

export const StaffDocumentModal = ({ isOpen, onClose, employee }) => {
  const { settings = {} } = useApp();
  const [activeDocTab, setActiveDocTab] = useState('offer'); // 'offer', 'appointment', 'experience'
  const [offerLetterText, setOfferLetterText] = useState('');
  const [appointmentLetterText, setAppointmentLetterText] = useState('');
  const [experienceCertificateText, setExperienceCertificateText] = useState('');
  const [isDocumentEditing, setIsDocumentEditing] = useState(false);

  useEffect(() => {
    if (!employee) return;
    setOfferLetterText(buildOfferLetterText(employee, settings));
    setAppointmentLetterText(buildAppointmentLetterText(employee, settings));
    setExperienceCertificateText(buildExperienceCertificateText(employee, settings));
    setIsDocumentEditing(false);
  }, [employee?.id, employee?.empCode, employee?.employeeId, employee?.name, employee?.designation, employee?.department, employee?.dateOfJoining, employee?.joinDate, employee?.basicSalary, employee?.salary, employee?.loginFromTime, employee?.loginToTime, settings.companyName, settings.address, settings.email, settings.offerLetterPlace, settings.offerLetterEmail]);

  if (!isOpen || !employee) return null;

  const staffId = employee.empCode || employee.employeeId || employee.id || 'HTS-EMP-101';
  const name = employee.name || 'Staff Member';
  const designation = employee.designation || 'Software Engineer';
  const department = employee.department || 'Engineering';
  const doj = employee.dateOfJoining || employee.joinDate || '01-Aug-2025';
  const basicSalary = Number(employee.basicSalary || employee.salary || 45000);
  const hra = Math.round(basicSalary * 0.4);
  const specialAllowance = Math.round(basicSalary * 0.35);
  const grossMonthly = basicSalary + hra + specialAllowance;
  const annualCtc = grossMonthly * 12;
  const documentHeading = activeDocTab === 'offer' ? 'OFFER LETTER' : activeDocTab === 'appointment' ? 'APPOINTMENT LETTER' : 'EXPERIENCE CERTIFICATE';
  const companyLogo = settings.companyLogo || defaultCompanyLogo;
  const offerParagraphs = offerLetterText.split(/\n\n+/);
  const renderEditableDocument = (content, setContent, documentType) => (
    <>
      {isDocumentEditing && <div className="staff-document-no-print">
        <textarea
          value={content.replace(/\n\n\[\[COMPANY_SIGNATURE\]\]\n\n/, '\n\n')}
          onChange={event => {
            const editableText = event.target.value;
            const anchor = documentType === 'appointment' || documentType === 'experience' ? /\n\n(?=Authorized Signatory(?:\n|$))/i : /\n\n(?=EMPLOYEE ACCEPTANCE(?:\n|$))/i;
            setContent(editableText.replace(anchor, '\n\n[[COMPANY_SIGNATURE]]\n\n'));
          }}
          aria-label={`Edit all ${documentType} content`}
          className="min-h-[620px] w-full resize-y rounded-xl border border-blue-300 bg-white p-4 text-[11px] leading-relaxed text-slate-800 outline-none focus:ring-2 focus:ring-blue-200"
        />
        <p className="mt-1 text-[10px] text-slate-500">Edit the full document text. The company logo and signature image stay in place.</p>
      </div>}
      <div className={`staff-offer-print-content space-y-3 ${isDocumentEditing ? 'hidden' : ''}`}>
        {content.split(/\n\n+/).map((paragraph, index, blocks) => {
          const trimmed = paragraph.trim();
          if (trimmed === '[[COMPANY_SIGNATURE]]') return <div key={index} className="py-1"><img src={companySignature} alt="Authorized signatory signature" className="h-12 w-32 object-contain object-left mix-blend-multiply" /><div className="text-slate-500">Signature</div></div>;
          if (/^(Ref:|Certificate Ref:)/.test(trimmed) && trimmed.includes('\n')) {
            const [reference, date] = trimmed.split('\n');
            return <div key={index} className="flex justify-between gap-4 font-semibold text-slate-900"><span>{reference}</span><span className="text-right">{date}</span></div>;
          }
          const isHeading = /^\d+\.\s/.test(trimmed) || /^(EMPLOYEE ACCEPTANCE|FORMAL APPOINTMENT LETTER|Accepted & Agreed By:?)$/.test(trimmed);
          const isAddressLine = /^(To:|Subject:|Dear |For |Authorized Signatory|Name:|Designation:|Employee Name:|Signature:)/.test(trimmed);
          return <p key={index} className={isHeading || isAddressLine ? 'font-bold text-slate-900 whitespace-pre-line' : 'whitespace-pre-line leading-[1.8]'}>{paragraph}</p>;
        })}
      </div>
    </>
  );

  const handlePrint = () => {
    const cleanup = () => document.body.classList.remove('staff-document-printing');
    document.body.classList.add('staff-document-printing');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  };

  const handleDownloadPDF = () => {
    if (activeDocTab === 'offer') {
      generateOfferLetterPDF(employee, settings, offerLetterText);
    } else if (activeDocTab === 'appointment') {
      generateAppointmentLetterPDF(employee, settings, appointmentLetterText);
    } else {
      generateExperienceCertificatePDF(employee, settings, experienceCertificateText);
    }
  };

  return createPortal((
    <div className="staff-document-modal-shell fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 z-50 animate-in fade-in duration-200">
      <div className="staff-document-modal-content bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="staff-document-no-print bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img 
              src={employee.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} 
              alt={name} 
              className="w-10 h-10 rounded-full object-cover border-2 border-indigo-400"
            />
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-base text-white">{name}</h3>
                <span className="text-[11px] font-mono bg-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30">
                  {staffId}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {designation} • {department} • Joined: {doj}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsDocumentEditing(value => !value)}
              className="inline-flex items-center space-x-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold px-3 py-1.5 rounded-xl shadow-sm transition"
              title={isDocumentEditing ? 'Finish editing document' : `Edit ${documentHeading.toLowerCase()}`}
            >
              {isDocumentEditing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              <span>{isDocumentEditing ? 'Done Editing' : activeDocTab === 'offer' ? 'Edit Letter' : 'Edit Content'}</span>
            </button>
            <button
              onClick={handleDownloadPDF}
              className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow-sm transition"
              title="Download PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center space-x-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold px-3 py-1.5 rounded-xl transition"
              title="Print Document"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Selection Tabs */}
        <div className="staff-document-no-print bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => { setActiveDocTab('offer'); setIsDocumentEditing(false); }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeDocTab === 'offer'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>Offer Letter</span>
            </button>

            <button
              onClick={() => { setActiveDocTab('appointment'); setIsDocumentEditing(false); }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeDocTab === 'appointment'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>Appointment Letter</span>
            </button>

            <button
              onClick={() => { setActiveDocTab('experience'); setIsDocumentEditing(false); }}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeDocTab === 'experience'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>Experience Certificate</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-500 font-medium">
            Harix Tech Solutions
          </div>
        </div>

        {/* Document Preview Canvas */}
        <div className="staff-document-scroll p-6 overflow-y-auto flex-1 bg-slate-50">
          <div className="staff-document-print-root max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-12 text-slate-800 text-xs font-sans space-y-6">
            
            {/* Letterhead */}
            <div className="pb-3">
              <div className="relative flex min-h-32 items-center justify-center gap-4">
                <div className="min-w-0 flex-1 px-2 text-center sm:absolute sm:left-1/2 sm:top-1/2 sm:w-[78%] sm:flex-none sm:-translate-x-1/2 sm:-translate-y-1/2">
                  <div className="text-lg font-black tracking-tight"><span className="text-blue-600">HARIX</span> <span className="text-amber-600">TECH SOLUTIONS</span></div>
                  <div className="mt-1 text-[10px] text-slate-500">{settings.companyName || 'Harix Tech Solutions Pvt. Ltd.'}</div>
                  <div className="text-[10px] text-slate-400">{settings.address || 'No.22, 23, Nanjundapuram Main Rd, Ramanathapuram, Coimbatore, Tamil Nadu 641045'}</div>
                </div>
                <img src={companyLogo} alt="Harix Tech Solutions logo" className="ml-auto h-36 w-44 shrink-0 object-contain sm:absolute sm:right-0 sm:top-[calc(50%+2rem)] sm:ml-0 sm:-translate-y-1/2" />
              </div>
              <div className="mt-3 text-center text-sm font-extrabold tracking-widest text-slate-900">{documentHeading}</div>
              <div className="mt-1 text-center text-[9px] font-semibold tracking-wider text-blue-700">HUMAN RESOURCES &amp; TALENT DIVISION</div>
            </div>

            {/* TAB 1: OFFER LETTER */}
            {activeDocTab === 'offer' && (
              <div className="space-y-4 text-[11px] leading-[1.8] text-slate-800">
                {isDocumentEditing && <div className="staff-document-no-print">
                  <textarea value={offerLetterText.replace(/\n\n\[\[COMPANY_SIGNATURE\]\]\n\n/, '\n\n')} onChange={event => {
                    const editableText = event.target.value;
                    setOfferLetterText(editableText.replace(/\n\n(?=EMPLOYEE ACCEPTANCE(?:\n|$))/i, '\n\n[[COMPANY_SIGNATURE]]\n\n'));
                  }} aria-label="Edit all offer letter content" className="min-h-[620px] w-full resize-y rounded-xl border border-blue-300 bg-white p-4 text-[11px] leading-relaxed text-slate-800 outline-none focus:ring-2 focus:ring-blue-200" />
                  <p className="mt-1 text-[10px] text-slate-500">Edit the full letter text, including contact details, reference, offer terms, signatory, and employee acceptance. The logo and signature image stay in place.</p>
                </div>}
                <div className={`staff-offer-print-content space-y-3 ${isDocumentEditing ? 'hidden' : ''}`}>
                  {offerParagraphs.map((paragraph, index) => {
                    const trimmed = paragraph.trim();
                    if (/^Place:/.test(trimmed) && /^Ref:/.test((offerParagraphs[index + 1] || '').trim())) {
                      return <div key={index} className="grid grid-cols-2 gap-4 text-slate-700"><div className="whitespace-pre-line">{paragraph}</div><div className="whitespace-pre-line text-right">{offerParagraphs[index + 1]}</div></div>;
                    }
                    if (/^Ref:/.test(trimmed) && /^Place:/.test((offerParagraphs[index - 1] || '').trim())) return null;
                    if (trimmed === '[[COMPANY_SIGNATURE]]') return <div key={index} className="py-1"><img src={companySignature} alt="Authorized signatory signature" className="h-12 w-32 object-contain object-left mix-blend-multiply" /><div className="text-slate-500">Signature</div></div>;
                    const isHeading = /^\d+\.\s/.test(trimmed) || trimmed === 'EMPLOYEE ACCEPTANCE';
                    const isAddressLine = /^(Place:|Email:|Ref:|Date:|To:|Subject:|Dear |For |Authorized Signatory|Name:|Designation:|Employee Name:|Signature:)/.test(trimmed);
                    return <p key={index} className={isHeading || isAddressLine ? 'font-bold text-slate-900 whitespace-pre-line' : 'whitespace-pre-line leading-[1.8]'}>{paragraph}</p>;
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: APPOINTMENT LETTER */}
            {activeDocTab === 'appointment' && (
              <div className="space-y-4 text-[11px] leading-relaxed text-slate-800">
                {renderEditableDocument(appointmentLetterText, setAppointmentLetterText, 'appointment')}
              </div>
            )}

            {/* TAB 3: EXPERIENCE CERTIFICATE */}
            {activeDocTab === 'experience' && (
              <div className="space-y-5 text-[11px] leading-relaxed text-slate-800">
                {renderEditableDocument(experienceCertificateText, setExperienceCertificateText, 'experience')}
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  ), document.body);
};
