import { DeleteOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Drawer, Input, InputNumber, Typography } from 'antd';
import React, { useEffect, useState } from 'react';
import { useResponsiveViewport } from '@/hooks/useResponsiveViewport';
import { validateRegionalSecretReference } from '@/services/domainRules';
import type { EnvConfigOverride } from '@/types/domain';

const { Text } = Typography;

interface ConfigAndSecretRefEditorProps {
  open: boolean;
  appName: string;
  envIdentifier: string;
  canEdit: boolean;
  initialConfig?: EnvConfigOverride;
  onClose: () => void;
  onSave: (payload: {
    replicas: number;
    configValuesYaml: string;
    secretRefs: { key: string; referenceUri: string; description: string }[];
  }) => { ok: boolean; error?: string };
}

export const ConfigAndSecretRefEditor: React.FC<ConfigAndSecretRefEditorProps> = ({
  open,
  appName,
  envIdentifier,
  canEdit,
  initialConfig,
  onClose,
  onSave,
}) => {
  const { isMobile, getDrawerWidth } = useResponsiveViewport();
  const [replicas, setReplicas] = useState<number>(initialConfig?.replicas ?? 4);
  const [yamlText, setYamlText] = useState<string>(
    initialConfig?.configValuesYaml ?? 'logLevel: info\nmaxConcurrency: 1200',
  );
  const [secretRefs, setSecretRefs] = useState<
    { key: string; referenceUri: string; description: string }[]
  >(initialConfig?.secretRefs ?? []);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setReplicas(initialConfig?.replicas ?? 4);
    setYamlText(initialConfig?.configValuesYaml ?? 'logLevel: info\nmaxConcurrency: 1200');
    setSecretRefs(initialConfig?.secretRefs ?? []);
    setErrorMsg(null);
  }, [initialConfig, envIdentifier, open]);

  const handleSave = () => {
    for (const ref of secretRefs) {
      if (!ref.key.trim()) {
        setErrorMsg('密钥变量名不能为空');
        return;
      }
      const check = validateRegionalSecretReference(ref.referenceUri);
      if (!check.valid) {
        setErrorMsg(`${ref.key}: ${check.error}`);
        return;
      }
    }
    const res = onSave({ replicas, configValuesYaml: yamlText, secretRefs });
    if (!res.ok) {
      setErrorMsg(res.error ?? '保存失败');
      return;
    }
    setErrorMsg(null);
    onClose();
  };

  return (
    <Drawer
      title={`环境配置与区域本地密钥引用 · ${appName} / ${envIdentifier}`}
      width={getDrawerWidth(660)}
      open={open}
      onClose={onClose}
      extra={
        canEdit && (
          <Button type="primary" onClick={handleSave}>
            校验合规并保存配置
          </Button>
        )
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Alert
          type="info"
          showIcon
          icon={<LockOutlined />}
          message="跨境密钥零明文合规原则"
          description="全局控制面仅托管非敏感配置模板（Helm Values / ConfigMap）。所有密钥必须填写区域本地引用协议（kms://、ext-secret:// 或 vault://），由区域执行面在当地注入集群。"
        />

        {errorMsg && <Alert type="error" showIcon message={errorMsg} />}

        <div>
          <Text strong style={{ display: 'block', marginBottom: 6 }}>
            目标环境默认期望副本数（Replicas）
          </Text>
          <InputNumber
            min={1}
            max={100}
            value={replicas}
            disabled={!canEdit}
            onChange={(v) => setReplicas(Number(v ?? 1))}
          />
        </div>

        <div>
          <Text strong style={{ display: 'block', marginBottom: 6 }}>
            非敏感环境差异配置（Values YAML Override）
          </Text>
          <Input.TextArea
            rows={6}
            className="cndp-mono"
            value={yamlText}
            disabled={!canEdit}
            onChange={(e) => setYamlText(e.target.value)}
          />
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <Text strong>区域本地 KMS / ExternalSecret 引用映射</Text>
            {canEdit && (
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={() =>
                  setSecretRefs((prev) => [
                    ...prev,
                    {
                      key: 'NEW_SECRET_KEY',
                      referenceUri: `kms://${envIdentifier}/app/${appName}-secret`,
                      description: '区域本地密钥引用',
                    },
                  ])
                }
              >
                添加密钥引用
              </Button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {secretRefs.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12 }}>
                当前环境暂未配置区域本地密钥引用
              </Text>
            ) : (
              secretRefs.map((ref, idx) => (
                <div key={`${ref.key}-${idx}`} className="cndp-panel" style={{ padding: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <Input
                      size="small"
                      className="cndp-mono"
                      style={{ flex: isMobile ? '1 1 100%' : '0 0 170px' }}
                      value={ref.key}
                      disabled={!canEdit}
                      placeholder="环境变量名"
                      onChange={(e) =>
                        setSecretRefs((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)),
                        )
                      }
                    />
                    <Input
                      size="small"
                      className="cndp-mono"
                      style={{ flex: 1, minWidth: isMobile ? 'calc(100% - 36px)' : 240 }}
                      value={ref.referenceUri}
                      disabled={!canEdit}
                      placeholder="kms://... 或 ext-secret://..."
                      onChange={(e) =>
                        setSecretRefs((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, referenceUri: e.target.value } : item,
                          ),
                        )
                      }
                    />
                    {canEdit && (
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => setSecretRefs((prev) => prev.filter((_, i) => i !== idx))}
                      />
                    )}
                  </div>
                  <Input
                    size="small"
                    value={ref.description}
                    disabled={!canEdit}
                    placeholder="用途说明"
                    onChange={(e) =>
                      setSecretRefs((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item,
                        ),
                      )
                    }
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Drawer>
  );
};
