import { useState, useEffect, useCallback, useMemo } from 'react';
import { message, Modal } from 'antd';
import { reportingApi } from '@/api/reporting.api';
import { catalogApi } from '@/api/catalog.api';
import { importApi } from '@/api/import.api';
import { biIntegrationApi } from '@/api/bi-integration.api';
import type {
  ReportTemplate,
  DataPeriod,
  CicReportVersion,
  CicReportEvent,
  ReportAdjustmentAudit,
  ReportVersionFormula,
  ReportAggregation,
  AggregationSourceBatch,
  ReportArtifact,
  ValidationResult,
  ReportDelivery,
  ImportBatch,
} from '@/types';

export const useReportsManagement = () => {
  const initialUrlParams = useMemo(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );
  const initialUrlTemplate = initialUrlParams.get('template') || 'D10';
  const initialUrlPeriod = initialUrlParams.get('period') || '';
  const initialUrlPeriodId = initialUrlParams.get('periodId');

  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [periods, setPeriods] = useState<DataPeriod[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>(initialUrlTemplate);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(initialUrlPeriod);

  const [versions, setVersions] = useState<CicReportVersion[]>([]);
  const [aggregations, setAggregations] = useState<ReportAggregation[]>([]);
  const [deliveries, setDeliveries] = useState<ReportDelivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoadedReportData, setHasLoadedReportData] = useState(false);

  // Tabs State
  const [activeTab, setActiveTab] = useState<string>('versions');

  // Lineage Drawer State
  const [lineageDrawerOpen, setLineageDrawerOpen] = useState(false);
  const [sourceBatches, setSourceBatches] = useState<AggregationSourceBatch[]>([]);
  const [lineageLoading, setLineageLoading] = useState(false);

  // Validation Results Drawer State
  const [validationDrawerOpen, setValidationDrawerOpen] = useState(false);
  const [selectedAggId, setSelectedAggId] = useState<string>('');
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [validationLoading, setValidationLoading] = useState(false);

  // Version Timeline Drawer State
  const [versionEventsOpen, setVersionEventsOpen] = useState(false);
  const [versionEvents, setVersionEvents] = useState<CicReportEvent[]>([]);
  const [versionEventsLoading, setVersionEventsLoading] = useState(false);
  const [reportAdjustmentAudit, setReportAdjustmentAudit] = useState<ReportAdjustmentAudit[]>([]);
  const [reportVersionFormulaSnapshot, setReportVersionFormulaSnapshot] = useState<ReportVersionFormula[]>([]);

  // Version Reject Modal State
  const [rejectVersionModalOpen, setRejectVersionModalOpen] = useState(false);
  const [rejectVersionId, setRejectVersionId] = useState<string>('');

  // Report Adjustment Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustVersion, setAdjustVersion] = useState<CicReportVersion | null>(null);

  // Artifact Modal State
  const [artifactModalOpen, setArtifactModalOpen] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<CicReportVersion | null>(null);
  const [artifactsList, setArtifactsList] = useState<ReportArtifact[]>([]);
  const [generatingArtifact, setGeneratingArtifact] = useState(false);
  const [artifactsLoading, setArtifactsLoading] = useState(false);

  // Manual Aggregation Modal State
  const [manualAggModalOpen, setManualAggModalOpen] = useState(false);
  const [approvedBatches, setApprovedBatches] = useState<ImportBatch[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [submittingManualAgg, setSubmittingManualAgg] = useState(false);

  const loadInitialData = useCallback(async () => {
    try {
      const [tplData, prdData] = await Promise.all([
        catalogApi.getReportTemplates(),
        catalogApi.getDataPeriods(),
      ]);
      setTemplates((tplData || []).filter((template) => template.isActive));
      setPeriods(prdData || []);
      if (initialUrlPeriodId && prdData?.length) {
        const found = prdData.find((p) => String(p.id) === initialUrlPeriodId || p.code === initialUrlPeriodId);
        if (found) {
          setSelectedPeriod(found.code);
        }
      } else if (prdData?.length) {
        setSelectedPeriod((current) => current || prdData[0].code);
      }
      if (tplData?.length) {
        setSelectedTemplate((current) => current || tplData[0].reportCode);
      }
    } catch (err) {
      console.error(err);
    }
  }, [initialUrlPeriodId]);

  const loadReportData = useCallback(async () => {
    try {
      setLoading(true);
      const selectedPeriodId = periods.find((period) => period.code === selectedPeriod)?.id;
      const [verData, aggData, delData] = await Promise.all([
        reportingApi.getCicReportVersions({
          reportCode: selectedTemplate,
          dataPeriodId: selectedPeriodId,
        }),
        reportingApi.getAggregations({
          reportCode: selectedTemplate,
          dataPeriodId: selectedPeriodId,
        }),
        reportingApi.getReportDeliveries().catch(() => []),
      ]);
      setVersions(verData || []);
      setAggregations(aggData || []);
      setDeliveries(delData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setHasLoadedReportData(true);
    }
  }, [periods, selectedTemplate, selectedPeriod]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (selectedTemplate && selectedPeriod && periods.some((period) => period.code === selectedPeriod)) {
      loadReportData();
    }
  }, [periods, selectedTemplate, selectedPeriod, loadReportData]);

  // Auto Aggregation
  const handleAutoAggregate = async () => {
    if (!selectedTemplate || !selectedPeriod) {
      message.warning('Vui lòng chọn Biểu mẫu và Kỳ dữ liệu');
      return;
    }
    const periodObj = periods.find((p) => p.code === selectedPeriod || p.id === Number(selectedPeriod));
    if (!periodObj) {
      message.warning('Không tìm thấy thông tin kỳ dữ liệu được chọn');
      return;
    }
    try {
      setLoading(true);
      await reportingApi.createAutomaticAggregation({
        reportCode: selectedTemplate,
        dataPeriodId: periodObj.id,
      });
      message.success('Đã khởi tạo quy trình tổng hợp tự động thành công!');
      loadReportData();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || '';
      const errorCode = err?.response?.data?.error?.code;

      if (
        errorCode === 'IMPORT_BATCHES_NOT_READY' ||
        errorMsg.includes('No approved import batches') ||
        errorMsg.includes('not ready for this report and period')
      ) {
        Modal.confirm({
          title: 'Chưa có Lô dữ liệu nào được duyệt cho kỳ này!',
          content: `Hệ thống chưa tìm thấy Lô dữ liệu đã duyệt cho biểu mẫu ${selectedTemplate} trong kỳ ${periodObj.name || periodObj.code}. Bạn có muốn tự động quét dữ liệu từ bảng Staging (Tempo), tự động phê duyệt Lô và tổng hợp báo cáo ngay không?`,
          okText: 'Tự động lấy Tempo & Tổng hợp ngay',
          okButtonProps: { style: { background: '#003B95', borderColor: '#003B95' } },
          cancelText: 'Hủy bỏ',
          onOk: async () => {
            try {
              setLoading(true);
              message.loading('Đang đồng bộ dữ liệu từ bảng Staging (Tempo)...', 1.5);
              const syncRes = await biIntegrationApi.syncNow(periodObj.id, selectedTemplate, true);
              if (syncRes?.status !== 'APPROVED') {
                const batchCode = syncRes.batchCode || (syncRes as any).id;
                if (batchCode) {
                  message.loading('Đang phê duyệt Lô dữ liệu...', 1.5);
                  await importApi.approveImportBatch(String(batchCode));
                }
              }
              message.loading('Đang khởi chạy tổng hợp báo cáo...', 1.5);
              await reportingApi.createAutomaticAggregation({
                reportCode: selectedTemplate,
                dataPeriodId: periodObj.id,
              });
              message.success('Đã tự động lấy dữ liệu Staging và hoàn tất tổng hợp báo cáo thành công!');
              await loadReportData();
            } catch (autoErr: any) {
              console.error(autoErr);
              message.error(autoErr?.response?.data?.message || 'Có lỗi khi tự động tổng hợp từ Tempo');
            } finally {
              setLoading(false);
            }
          },
        });
      } else {
        console.error(err);
      }
    } finally {
      setLoading(false);
    }
  };

  // Manual Aggregation Open & Submit
  const handleOpenManualAggregation = async () => {
    if (!selectedTemplate || !selectedPeriod) {
      message.warning('Vui lòng chọn Biểu mẫu và Kỳ dữ liệu');
      return;
    }
    setManualAggModalOpen(true);
    setSelectedBatchIds([]);
    try {
      setBatchLoading(true);
      const periodObj = periods.find((p) => p.code === selectedPeriod);
      const batches = await importApi.getImportBatches({
        importType: selectedTemplate,
        status: 'APPROVED',
        dataPeriodId: periodObj?.id,
      });
      if (batches && batches.length > 0) {
        let consumedMap: Record<string, string> = {};
        try {
          consumedMap = await reportingApi.getConsumedSourceBatches(batches.map((b) => b.id)) || {};
        } catch (consumedErr) {
          console.error('Failed to load consumed source batches', consumedErr);
        }
        setApprovedBatches(
          batches.map((b) => ({
            ...b,
            aggregatedByAggregationId: consumedMap[b.id],
          }))
        );
      } else {
        setApprovedBatches([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setBatchLoading(false);
    }
  };

  const handleManualAggregateSubmit = async () => {
    if (!selectedBatchIds.length) {
      message.warning('Vui lòng chọn ít nhất một lô nguồn đã duyệt');
      return;
    }
    const periodObj = periods.find((p) => p.code === selectedPeriod);
    if (!periodObj) {
      message.warning('Không tìm thấy thông tin kỳ dữ liệu được chọn');
      return;
    }
    try {
      setSubmittingManualAgg(true);
      const created = await reportingApi.createManualAggregation({
        reportCode: selectedTemplate,
        dataPeriodId: periodObj.id,
        fromDate: periodObj.startDate,
        toDate: periodObj.endDate,
        sourceBatchIds: selectedBatchIds,
      });
      if (created?.id) {
        await reportingApi.startAggregation(created.id);
        await reportingApi.completeAggregation(created.id);
      }
      message.success('Đã hoàn tất đợt tổng hợp thủ công thành công!');
      setManualAggModalOpen(false);
      loadReportData();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingManualAgg(false);
    }
  };

  // Create CIC Report Version from Completed Aggregation
  const handleCreateVersionFromAggregation = async (agg: ReportAggregation) => {
    const periodObj = periods.find((p) => p.code === agg.dataPeriodCode || p.id === (agg as any).dataPeriodId) || periods[0];
    try {
      setLoading(true);
      // Reload before deriving the version number: recovery jobs may have created a draft after this screen loaded.
      const currentVersions = await reportingApi.getCicReportVersions({
        reportCode: agg.reportCode,
        dataPeriodId: periodObj ? periodObj.id : (agg as any).dataPeriodId,
      });
      const nextVersion = Math.max(0, ...currentVersions.map((version) => version.versionNumber || 0)) + 1;
      await reportingApi.createCicReportVersion({
        reportCode: agg.reportCode,
        dataPeriodId: periodObj ? periodObj.id : (agg as any).dataPeriodId,
        aggregationId: agg.id,
        versionNumber: nextVersion,
        reportingDate: periodObj ? periodObj.endDate : new Date().toISOString().slice(0, 10),
      });
      message.success(`Đã tạo thành công Phiên bản Báo cáo v${nextVersion}!`);
      await loadReportData();
      setActiveTab('versions');
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể tạo phiên bản báo cáo');
    } finally {
      setLoading(false);
    }
  };

  // Open Validation Drawer
  const handleOpenValidation = async (aggId: string) => {
    setSelectedAggId(aggId);
    setValidationDrawerOpen(true);
    try {
      setValidationLoading(true);
      const data = await reportingApi.getValidationResults(aggId);
      setValidationResults(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setValidationLoading(false);
    }
  };

  // Run Rules Check
  const handleRunRulesCheck = async (aggId: string) => {
    try {
      setLoading(true);
      const failures = await reportingApi.evaluateReportChecks({
        aggregationId: aggId,
        reportCode: selectedTemplate,
        values: {},
      });
      if (failures > 0) {
        message.warning(`Đã kiểm tra xong: phát hiện ${failures} vi phạm`);
      } else {
        message.success('Đã thực thi kiểm tra thành công — không phát hiện vi phạm');
      }
      await handleOpenValidation(aggId);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể thực thi kiểm tra quy tắc');
    } finally {
      setLoading(false);
    }
  };

  // Open Lineage Drawer
  const handleOpenLineage = async (aggId: string) => {
    setLineageDrawerOpen(true);
    try {
      setLineageLoading(true);
      const data = await reportingApi.getAggregationSources(aggId);
      setSourceBatches(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLineageLoading(false);
    }
  };

  // Version Approvals
  const handleApproveVersion = async (versionId: string) => {
    try {
      await reportingApi.approveCicReportVersion(versionId);
      message.success('Đã phê duyệt phiên bản báo cáo thành công!');
      loadReportData();
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể phê duyệt phiên bản');
    }
  };

  const handleRejectVersionSubmit = async (versionId: string, reason: string) => {
    try {
      await reportingApi.rejectCicReportVersion(versionId, reason);
      message.success('Đã từ chối phiên bản báo cáo!');
      setRejectVersionModalOpen(false);
      loadReportData();
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể từ chối phiên bản');
    }
  };

  const handleToggleVersionActive = async (versionId: string) => {
    try {
      await reportingApi.toggleVersionActive(versionId);
      message.success('Cập nhật trạng thái hiệu lực phiên bản thành công!');
      loadReportData();
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể cập nhật trạng thái');
    }
  };

  const handleOpenTimeline = async (versionId: string) => {
    setVersionEventsOpen(true);
    try {
      setVersionEventsLoading(true);
      const [events, adjustments, formulas] = await Promise.all([
        reportingApi.getVersionEvents(versionId),
        reportingApi.getReportAdjustmentAudit(versionId),
        reportingApi.getReportVersionFormulaSnapshot(versionId),
      ]);
      setVersionEvents(events || []);
      setReportAdjustmentAudit(adjustments || []);
      setReportVersionFormulaSnapshot(formulas || []);
    } catch (err) {
      console.error(err);
    } finally {
      setVersionEventsLoading(false);
    }
  };

  // Artifacts
  const loadArtifacts = async (versionId: string) => {
    try {
      setArtifactsLoading(true);
      const data = await reportingApi.getArtifactsByVersionId(versionId);
      setArtifactsList(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setArtifactsLoading(false);
    }
  };

  const handleOpenArtifacts = async (version: CicReportVersion) => {
    setSelectedVersion(version);
    setArtifactModalOpen(true);
    loadArtifacts(version.id);
  };

  const handleGenerateArtifact = async () => {
    if (!selectedVersion) return;
    try {
      setGeneratingArtifact(true);
      const formattedDate = (selectedVersion.reportingDate || new Date().toISOString().slice(0, 10)).replace(/[^0-9]/g, '');
      await reportingApi.generateArtifacts({
        reportCode: selectedTemplate,
        aggregationId: selectedVersion.aggregationId,
        reportingUnitCode: '79301001',
        reportingDate: formattedDate,
        reporterName: 'He thong tu dong',
        reporterPhone: '0901234567',
        reporterEmail: 'admin@bank.com',
        sequence: selectedVersion.versionNumber,
        reportVersionId: selectedVersion.id,
      });
      message.success('Đã đóng gói thành công tệp báo cáo chuẩn CIC');
      loadArtifacts(selectedVersion.id);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Lỗi khi đóng gói tệp báo cáo');
    } finally {
      setGeneratingArtifact(false);
    }
  };

  const handleExportAdjustedArtifact = async () => {
    if (!selectedVersion) return;
    try {
      setGeneratingArtifact(true);
      await reportingApi.exportAdjustedSbvReport(selectedVersion.id);
      message.success('Đã xuất Excel SBV từ snapshot version điều chỉnh');
      await loadArtifacts(selectedVersion.id);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Không thể xuất Excel version điều chỉnh');
    } finally {
      setGeneratingArtifact(false);
    }
  };

  // Deliveries
  const handleDispatch = async (deliveryIdOrVersionId: string, destination?: string) => {
    try {
      const del = deliveries.find((d) => d.id === deliveryIdOrVersionId);
      const targetVersionId = del ? del.reportVersionId : deliveryIdOrVersionId;
      const targetDest = destination || (del ? del.destination : 'CIC');
      await reportingApi.dispatchReportDelivery({ reportVersionId: targetVersionId, destination: targetDest });
      message.success('Đã kích hoạt gửi tệp báo cáo sang CIC!');
      setTimeout(() => loadReportData(), 1200);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Lỗi khi kích hoạt gửi báo cáo');
    }
  };

  const handleRetry = async (deliveryId: string) => {
    try {
      await reportingApi.retryReportDelivery(deliveryId);
      message.success('Đã kích hoạt gửi lại tệp báo cáo sang CIC!');
      setTimeout(() => loadReportData(), 1200);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Lỗi khi gửi lại báo cáo');
    }
  };

  const handleSendApprovedVersion = async (version: CicReportVersion, destination: string = 'CIC') => {
    try {
      await reportingApi.dispatchReportDelivery({ reportVersionId: version.id, destination });
      message.success(`Đã nộp phiên bản v${version.versionNumber} sang kênh ${destination.toUpperCase()}!`);
      setTimeout(() => loadReportData(), 1000);
    } catch (err: any) {
      console.error(err);
      message.error(err?.response?.data?.message || 'Lỗi khi nộp phiên bản báo cáo');
    }
  };

  return {
    templates,
    periods,
    selectedTemplate,
    setSelectedTemplate,
    selectedPeriod,
    setSelectedPeriod,
    versions,
    aggregations,
    deliveries,
    loading: loading || !hasLoadedReportData,
    activeTab,
    setActiveTab,
    loadReportData,

    // Lineage Drawer
    lineageDrawerOpen,
    setLineageDrawerOpen,
    sourceBatches,
    lineageLoading,
    handleOpenLineage,

    // Validation Drawer
    validationDrawerOpen,
    setValidationDrawerOpen,
    selectedAggId,
    validationResults,
    validationLoading,
    handleOpenValidation,
    handleRunRulesCheck,

    // Version Timeline
    versionEventsOpen,
    setVersionEventsOpen,
    versionEvents,
    versionEventsLoading,
    reportAdjustmentAudit,
    reportVersionFormulaSnapshot,
    handleOpenTimeline,

    // Reject Modal
    rejectVersionModalOpen,
    setRejectVersionModalOpen,
    rejectVersionId,
    setRejectVersionId,
    handleRejectVersionSubmit,

    // Adjust Modal
    adjustModalOpen,
    setAdjustModalOpen,
    adjustVersion,
    setAdjustVersion,

    // Artifact Modal
    artifactModalOpen,
    setArtifactModalOpen,
    selectedVersion,
    artifactsList,
    generatingArtifact,
    artifactsLoading,
    handleOpenArtifacts,
    handleGenerateArtifact,
    handleExportAdjustedArtifact,

    // Manual Aggregation Modal
    manualAggModalOpen,
    setManualAggModalOpen,
    approvedBatches,
    selectedBatchIds,
    setSelectedBatchIds,
    batchLoading,
    submittingManualAgg,
    handleOpenManualAggregation,
    handleManualAggregateSubmit,

    // Additional Handlers
    handleAutoAggregate,
    handleCreateVersionFromAggregation,
    handleApproveVersion,
    handleToggleVersionActive,
    handleDispatch,
    handleRetry,
    handleSendApprovedVersion,
  };
};
