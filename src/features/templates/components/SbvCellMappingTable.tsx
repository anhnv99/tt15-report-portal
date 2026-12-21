import React, { useMemo } from 'react';
import { Alert, Button, Empty, Spin, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';

const { Text } = Typography;

export interface SbvCellMappingItem {
  reportCode: string;
  sheetCode: string;
  lineCode: string;
  columnCode: string;
  workbookSheet: string;
  excelRow: number;
  excelColumn: number;
}

export interface SbvFormulaItem {
  lineCode: string;
  columnCode: string;
  expression: string;
}

interface SbvCellMappingTableProps {
  mappings: SbvCellMappingItem[];
  formulas: SbvFormulaItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function toExcelColumnLetter(col: number): string {
  let n = col;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || '?';
}

/** Displays SBV coordinate-based cell mappings and configured adjustment formulas inside TemplateDetailDrawer. */
export const SbvCellMappingTable: React.FC<SbvCellMappingTableProps> = ({
  mappings,
  formulas,
  loading,
  error,
  onRetry,
}) => {
  const formulaMap = useMemo(() => {
    const map = new Map<string, string>();
    formulas.forEach((f) => map.set(`${f.lineCode}::${f.columnCode}`, f.expression));
    return map;
  }, [formulas]);

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: 'center' }}>
        <Spin tip="Đang tải cấu hình tọa độ ô Excel & công thức..." />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không thể tải cấu hình tọa độ ô Excel"
        description={error}
        action={
          <Button size="small" onClick={onRetry}>
            Thử lại
          </Button>
        }
      />
    );
  }

  if (!mappings.length) {
    return <Empty description="Chưa có cấu hình tọa độ ô Excel" />;
  }

  const columns: ColumnsType<SbvCellMappingItem> = [
    {
      title: 'STT',
      key: 'stt',
      width: 60,
      align: 'center',
      render: (_, __, idx) => idx + 1,
    },
    {
      title: 'Sheet',
      dataIndex: 'workbookSheet',
      width: 110,
      render: (val) => <Tag color="geekblue">{val}</Tag>,
    },
    {
      title: 'Mã Dòng',
      dataIndex: 'lineCode',
      width: 120,
      render: (val) => (
        <Text code strong style={{ color: '#003B95' }}>
          {val}
        </Text>
      ),
    },
    {
      title: 'Mã Cột',
      dataIndex: 'columnCode',
      width: 110,
      render: (val) => <Tag color="cyan">{val}</Tag>,
    },
    {
      title: 'Tọa Độ Excel',
      key: 'excelCoord',
      width: 140,
      render: (_, r) => {
        const ref = `${toExcelColumnLetter(r.excelColumn)}${r.excelRow}`;
        return (
          <Tag color="purple" style={{ fontFamily: 'monospace', fontWeight: 600 }}>
            {r.workbookSheet}!{ref}
          </Tag>
        );
      },
    },
    {
      title: 'Công Thức Cấu Hình',
      key: 'formula',
      render: (_, r) => {
        const expr = formulaMap.get(`${r.lineCode}::${r.columnCode}`);
        return expr ? (
          <Text code style={{ fontSize: 12 }}>
            {expr}
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Số liệu đầu vào (Snapshot / Core)
          </Text>
        );
      },
    },
  ];

  return (
    <Table
      dataSource={mappings}
      rowKey={(r) => `${r.sheetCode}-${r.lineCode}-${r.columnCode}`}
      pagination={{ pageSize: 12, showSizeChanger: false }}
      size="small"
      scroll={{ x: 760 }}
      columns={columns}
    />
  );
};
