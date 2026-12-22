import React from 'react';
import { Alert, Modal, Table, Tag, Typography, Space, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { ImportBatch } from '@/types';
import { ContextualHelp } from '@/components/ContextualHelp';

const { Text } = Typography;

interface ManualAggregationModalProps {
  open: boolean;
  batches: ImportBatch[];
  selectedBatchIds: string[];
  loading: boolean;
  submitting: boolean;
  onCancel: () => void;
  onSelectionChange: (ids: string[]) => void;
  onSubmit: () => Promise<void>;
}

export const ManualAggregationModal: React.FC<ManualAggregationModalProps> = ({
  open,
  batches,
  selectedBatchIds,
  loading,
  submitting,
  onCancel,
  onSelectionChange,
  onSubmit,
}) => {
  const availableCount = batches.filter((b) => !b.aggregatedByAggregationId).length;

  const columns: ColumnsType<ImportBatch> = [
    {
      title: 'Mã Lô',
      key: 'batchCode',
      width: 140,
      render: (_, r) => {
        const code = r.batchCode || r.id;
        return <Text code copyable={{ text: code }}>{code ? `${code.substring(0, 8)}...` : '-'}</Text>;
      },
    },
    {
      title: 'Tên Tệp Đã Import',
      dataIndex: 'fileName',
      key: 'fileName',
      render: (f) => <Text strong>{f}</Text>,
    },
    {
      title: 'Số Dòng Hợp Lệ',
      dataIndex: 'validRows',
      key: 'validRows',
      width: 140,
      render: (v) => <Tag color="green">{v?.toLocaleString() || 0} dòng</Tag>,
    },
    {
      title: 'Trạng Thái Tổng Hợp',
      key: 'aggregationStatus',
      width: 210,
      render: (_, r) => {
        if (r.aggregatedByAggregationId) {
          const aggId = r.aggregatedByAggregationId;
          return (
            <Tooltip title={aggId}>
              <Tag color="default">Đã tổng hợp (AGG-{aggId.slice(0, 8).toUpperCase()})</Tag>
            </Tooltip>
          );
        }
        return <Tag color="blue">Chưa tổng hợp</Tag>;
      },
    },
    {
      title: 'Thời Gian Upload',
      key: 'uploadedAt',
      width: 160,
      render: (_, r) => {
        const d = r.submittedAt || r.createdAt;
        return d ? new Date(d).toLocaleString('vi-VN') : '-';
      },
    },
  ];

  return (
    <Modal
      title={<Space><span>Tổng Hợp Thủ Công (Chọn Các Lô Đã Duyệt)</span><ContextualHelp inline content="Chỉ những lô dữ liệu đã được Checker phê duyệt (APPROVED) trong kỳ mới hiển thị tại đây để tổng hợp." /></Space>}
      open={open}
      onCancel={onCancel}
      onOk={onSubmit}
      confirmLoading={submitting}
      okText="Thực Hiện Tổng Hợp"
      cancelText="Hủy"
      okButtonProps={{ disabled: selectedBatchIds.length === 0 }}
      width={880}
    >
      {!loading && batches.length > 0 && availableCount === 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Tất cả các lô đã duyệt trong kỳ này đã được tổng hợp"
          description="Mỗi lô dữ liệu đã duyệt chỉ thuộc về một đợt tổng hợp duy nhất. Để tạo đợt tổng hợp mới, vui lòng nạp và phê duyệt lô dữ liệu mới tại màn hình Nạp Dữ Liệu."
        />
      )}
      <Table
        columns={columns}
        dataSource={batches}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 5 }}
        size="small"
        rowSelection={{
          type: 'checkbox',
          selectedRowKeys: selectedBatchIds,
          onChange: (keys) => onSelectionChange(keys as string[]),
          getCheckboxProps: (record) => ({
            disabled: Boolean(record.aggregatedByAggregationId),
          }),
        }}
      />
    </Modal>
  );
};
