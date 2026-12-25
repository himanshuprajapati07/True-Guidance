import React, { useState, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  Users,
  BookOpen,
  FolderKanban,
  UserCheck,
  Share2,
  MessageSquareHeart,
  Download,
  Calendar,
  Loader2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { adminService } from '../../services/api';

// Register Chart.js elements
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const REPORT_TABS = [
  { id: 'summary', label: 'Summary', title: 'Platform Summary', icon: FileSpreadsheet, color: 'text-sky-600 bg-sky-50' },
  { id: 'users', label: 'Users', title: 'Users Directory', icon: Users, color: 'text-indigo-600 bg-indigo-50' },
  { id: 'resources', label: 'Resources', title: 'Study Resources', icon: BookOpen, color: 'text-teal-600 bg-teal-50' },
  { id: 'projects', label: 'Projects', title: 'Projects Registry', icon: FolderKanban, color: 'text-purple-600 bg-purple-50' },
  { id: 'mentorship', label: 'Mentorship', title: 'Mentorship Activity', icon: UserCheck, color: 'text-amber-600 bg-amber-50' },
  { id: 'connections', label: 'Connections', title: 'Connections Network', icon: Share2, color: 'text-emerald-600 bg-emerald-50' },
  { id: 'feedback', label: 'Feedback', title: 'Feedback & Ratings', icon: MessageSquareHeart, color: 'text-rose-600 bg-rose-50' },
];

export const AdminReports = () => {
  const [selectedType, setSelectedType] = useState('summary');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState(null);

  // Date filters
  const [datePreset, setDatePreset] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  // Chart instances refs for capturing images in PDF
  const chartRefs = useRef({});

  // Fetch report data
  const fetchReport = async (type = selectedType, from = fromDate, to = toDate) => {
    setLoading(true);
    setError(null);
    setCurrentPage(1);
    try {
      const res = await adminService.getReportData(type, {
        from: from || undefined,
        to: to || undefined,
      });
      setReportData(res.data);
    } catch (err) {
      console.error('Failed to load MIS report:', err);
      setError(err.response?.data?.message || 'Failed to load report data from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(selectedType, fromDate, toDate);
  }, [selectedType, fromDate, toDate]);

  // Handle Preset selection
  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === '7d') {
      const d = new Date();
      d.setDate(now.getDate() - 7);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(now.toISOString().slice(0, 10));
    } else if (preset === '30d') {
      const d = new Date();
      d.setDate(now.getDate() - 30);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(now.toISOString().slice(0, 10));
    }
  };

  // Safe table invoker
  const runAutoTable = (doc, options) => {
    if (typeof autoTable === 'function') {
      autoTable(doc, options);
    } else if (typeof doc.autoTable === 'function') {
      doc.autoTable(options);
    }
  };

  // CSV Export
  const handleDownloadCsv = () => {
    if (!reportData) return;
    try {
      const sanitizeCell = (val) => {
        if (val === null || val === undefined) return '""';
        let str = String(val);
        // Formula injection mitigation: prefix =, +, -, @ with single quote
        if (/^[=+\-@]/.test(str)) {
          str = "'" + str;
        }
        return `"${str.replace(/"/g, '""')}"`;
      };

      const lines = [
        `Report Title: ${reportData.title}`,
        `Generated At: ${new Date(reportData.generatedAt).toLocaleString()}`,
        `Date Range: ${reportData.range?.from || 'Start'} to ${reportData.range?.to || 'Present'}`,
        '',
        reportData.columns.map(sanitizeCell).join(','),
        ...reportData.rows.map((row) => row.map(sanitizeCell).join(',')),
      ];

      const csvContent = '\uFEFF' + lines.join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `true-guidance-${selectedType}-${dateStr}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportMessage({ type: 'success', text: `Downloaded ${reportData.title} CSV.` });
    } catch (err) {
      console.error('CSV Export Error:', err);
      setExportMessage({ type: 'error', text: 'Failed to generate CSV file.' });
    }
  };

  // PDF Export
  const handleDownloadPdf = async () => {
    if (!reportData) return;
    setExporting(true);
    setExportMessage(null);

    try {
      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 14;

      // 1. Header
      doc.setFillColor(15, 23, 42); // Navy 900
      doc.rect(0, 0, pageWidth, 28, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text('GLS University — True Guidance', margin, 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(56, 189, 248); // Sky 400
      doc.text(reportData.title, margin, 19);

      doc.setFontSize(8);
      doc.setTextColor(203, 213, 225);
      const metaText = `Generated: ${new Date(reportData.generatedAt).toLocaleString()}  |  Range: ${
        reportData.range?.from || 'Start'
      } to ${reportData.range?.to || 'Present'}`;
      doc.text(metaText, margin, 24);

      let currentY = 34;

      // 2. KPI Summary Table
      if (reportData.kpis && reportData.kpis.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('Key Performance Indicators', margin, currentY);
        currentY += 4;

        const kpiHeaders = reportData.kpis.map((k) => k.label);
        const kpiValues = reportData.kpis.map((k) => String(k.value));

        runAutoTable(doc, {
          startY: currentY,
          head: [kpiHeaders],
          body: [kpiValues],
          theme: 'grid',
          headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8, halign: 'center' },
          bodyStyles: { fontStyle: 'bold', fontSize: 10, textColor: [2, 132, 199], halign: 'center' },
          margin: { left: margin, right: margin },
        });

        currentY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 8 : currentY + 20;
      }

      // 3. Render Charts as Images
      if (reportData.charts && reportData.charts.length > 0) {
        for (const chart of reportData.charts) {
          const chartInstance = chartRefs.current[chart.id];
          if (chartInstance && typeof chartInstance.toBase64Image === 'function') {
            const chartImg = chartInstance.toBase64Image();

            // Check if page has enough room for chart (need ~70mm)
            if (currentY + 70 > pageHeight - 20) {
              doc.addPage();
              currentY = 16;
            }

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10);
            doc.setTextColor(30, 41, 59);
            doc.text(chart.title, margin, currentY);
            currentY += 3;

            doc.addImage(chartImg, 'PNG', margin, currentY, pageWidth - margin * 2, 60);
            currentY += 66;
          }
        }
      }

      // 4. Data Table
      if (reportData.columns && reportData.rows && reportData.rows.length > 0) {
        if (currentY + 40 > pageHeight - 20) {
          doc.addPage();
          currentY = 16;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('Detailed Telemetry Records', margin, currentY);
        currentY += 4;

        runAutoTable(doc, {
          startY: currentY,
          head: [reportData.columns],
          body: reportData.rows,
          showHead: 'everyPage',
          theme: 'striped',
          headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold' },
          bodyStyles: { fontSize: 7, textColor: [51, 65, 85] },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          margin: { left: margin, right: margin },
        });
      }

      // 5. Footer: "Page X of Y" on every page
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // Slate 400
        doc.text('GLS University — True Guidance Institutional MIS', margin, pageHeight - 8);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      doc.save(`true-guidance-${selectedType}-${dateStr}.pdf`);
      setExportMessage({ type: 'success', text: `Downloaded ${reportData.title} PDF.` });
    } catch (err) {
      console.error('PDF Export Error:', err);
      setExportMessage({ type: 'error', text: 'Failed to generate PDF document.' });
    } finally {
      setExporting(false);
    }
  };

  // Full Combined MIS Report (PDF)
  const handleDownloadFullReport = async () => {
    setExporting(true);
    setExportMessage(null);

    try {
      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 14;

      const types = ['summary', 'users', 'resources', 'projects', 'mentorship', 'connections', 'feedback'];

      for (let idx = 0; idx < types.length; idx++) {
        const type = types[idx];
        const res = await adminService.getReportData(type, {
          from: fromDate || undefined,
          to: toDate || undefined,
        });
        const secData = res.data;

        if (idx > 0) {
          doc.addPage();
        }

        // Section Banner
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, pageWidth, 28, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(15);
        doc.setTextColor(255, 255, 255);
        doc.text('GLS University — Comprehensive MIS Report', margin, 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(56, 189, 248);
        doc.text(`Section ${idx + 1}: ${secData.title}`, margin, 19);

        doc.setFontSize(8);
        doc.setTextColor(203, 213, 225);
        const meta = `Generated: ${new Date().toLocaleString()}  |  Range: ${
          secData.range?.from || 'Start'
        } to ${secData.range?.to || 'Present'}`;
        doc.text(meta, margin, 24);

        let curY = 34;

        // Section KPIs
        if (secData.kpis && secData.kpis.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(15, 23, 42);
          doc.text('Key Metrics', margin, curY);
          curY += 4;

          const heads = secData.kpis.map((k) => k.label);
          const vals = secData.kpis.map((k) => String(k.value));

          runAutoTable(doc, {
            startY: curY,
            head: [heads],
            body: [vals],
            theme: 'grid',
            headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7, halign: 'center' },
            bodyStyles: { fontStyle: 'bold', fontSize: 9, textColor: [2, 132, 199], halign: 'center' },
            margin: { left: margin, right: margin },
          });

          curY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 8 : curY + 18;
        }

        // Section Table
        if (secData.columns && secData.rows && secData.rows.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(15, 23, 42);
          doc.text('Data Roster (Sample Records)', margin, curY);
          curY += 4;

          // Limit to first 30 rows in comprehensive report
          const sampleRows = secData.rows.slice(0, 30);

          runAutoTable(doc, {
            startY: curY,
            head: [secData.columns],
            body: sampleRows,
            showHead: 'everyPage',
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 6.5, fontStyle: 'bold' },
            bodyStyles: { fontSize: 6.5, textColor: [51, 65, 85] },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            margin: { left: margin, right: margin },
          });
        }
      }

      // Add footers on every page
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('GLS University — True Guidance Master MIS Report', margin, pageHeight - 8);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      doc.save(`true-guidance-full-mis-report-${dateStr}.pdf`);
      setExportMessage({ type: 'success', text: 'Downloaded Full Comprehensive MIS Report (PDF).' });
    } catch (err) {
      console.error('Full PDF Error:', err);
      setExportMessage({ type: 'error', text: 'Failed to generate comprehensive MIS report.' });
    } finally {
      setExporting(false);
    }
  };

  // Render chart helper
  const renderChart = (chart) => {
    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 10,
            font: { size: 10 },
          },
        },
        tooltip: {
          padding: 8,
          boxPadding: 4,
        },
      },
    };

    const data = {
      labels: chart.labels || [],
      datasets: chart.datasets || [],
    };

    const refCallback = (el) => {
      if (el) {
        chartRefs.current[chart.id] = el;
      }
    };

    if (chart.type === 'pie') {
      return (
        <div key={chart.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">{chart.title}</h4>
          <div className="h-64 relative flex items-center justify-center">
            <Pie ref={refCallback} data={data} options={commonOptions} />
          </div>
        </div>
      );
    }

    if (chart.type === 'line') {
      return (
        <div key={chart.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
          <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">{chart.title}</h4>
          <div className="h-64 relative">
            <Line ref={refCallback} data={data} options={commonOptions} />
          </div>
        </div>
      );
    }

    return (
      <div key={chart.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
        <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">{chart.title}</h4>
        <div className="h-64 relative">
          <Bar ref={refCallback} data={data} options={commonOptions} />
        </div>
      </div>
    );
  };

  // Pagination calculation
  const rows = reportData?.rows || [];
  const totalRows = rows.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  const paginatedRows = rows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Management Information System (MIS)</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time visual telemetry, analytical charts, and institutional PDF/CSV exports
          </p>
        </div>

        {/* Global Full Report Button */}
        <button
          onClick={handleDownloadFullReport}
          disabled={exporting}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors self-start sm:self-auto disabled:opacity-50"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4 text-sky-400" />}
          <span>Download Full MIS Report (PDF)</span>
        </button>
      </div>

      {/* Alert / Toast notification */}
      {exportMessage && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between border ${
            exportMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {exportMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{exportMessage.text}</span>
          </div>
          <button onClick={() => setExportMessage(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 text-rose-800 text-xs font-semibold flex items-center justify-between border border-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-600 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Report Module Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isSelected = selectedType === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedType(tab.id)}
              className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col justify-between ${
                isSelected
                  ? 'bg-slate-900 border-slate-900 text-white shadow-md'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${
                  isSelected ? 'bg-sky-500/20 text-sky-400' : tab.color
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold tracking-tight">{tab.label}</div>
                <div className={`text-[10px] mt-0.5 truncate ${isSelected ? 'text-slate-400' : 'text-slate-400'}`}>
                  {tab.title}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter and Action Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Date Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'all', label: 'All Time' },
              { id: '30d', label: 'Last 30 Days' },
              { id: '7d', label: 'Last 7 Days' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => handlePresetChange(p.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  datePreset === p.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="text-[11px] font-semibold text-slate-400">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setDatePreset('custom');
              }}
              className="px-2.5 py-1 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
            />
            <span className="text-[11px] font-semibold text-slate-400">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setDatePreset('custom');
              }}
              className="px-2.5 py-1 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
            />
          </div>
        </div>

        {/* Action Buttons for Current Report */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadCsv}
            disabled={loading || exporting || !reportData}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>

          <button
            onClick={handleDownloadPdf}
            disabled={loading || exporting || !reportData}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="py-24 text-center">
          <div className="w-10 h-10 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">Compiling real-time MIS telemetry...</p>
        </div>
      ) : !reportData ? (
        <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
          No report telemetry available for the selected parameters.
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          {reportData.kpis && reportData.kpis.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {reportData.kpis.map((kpi, idx) => (
                <div
                  key={idx}
                  className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between"
                >
                  <span className="text-xs font-bold text-slate-500">{kpi.label}</span>
                  <div className="text-2xl font-black text-slate-800 tracking-tight mt-2">{kpi.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Charts Grid */}
          {reportData.charts && reportData.charts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {reportData.charts.map((chart) => renderChart(chart))}
            </div>
          )}

          {/* Data Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800">{reportData.title} Table</h3>
                <p className="text-xs text-slate-400">Total {totalRows} verified records in this date range</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    {reportData.columns.map((col, idx) => (
                      <th key={idx} className="py-3 px-5">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={reportData.columns.length} className="py-12 text-center text-slate-400 text-xs">
                        No records found matching current date criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70 transition-colors">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-3 px-5 text-slate-700">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div>
                  Showing {(currentPage - 1) * rowsPerPage + 1} to {Math.min(currentPage * rowsPerPage, totalRows)} of{' '}
                  {totalRows} entries
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="px-3 py-1 font-semibold text-slate-800">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
