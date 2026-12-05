// TechnoTUT/utone-tuner の web/src/App.tsx から、アプリの外枠に関わる部分だけを抜き出したもの。
// ヘッダー・ロゴの切り替え・ライト/ダークの切り替え・接続状態の表示・左パネルと本文のレイアウト・カードの組み方を示す。
// utone-tuner 固有の処理は取り除き、プレースホルダーに置き換えている。
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, Layout, LayoutContent, LayoutHeader, LayoutPanel, VStack} from '@astryxdesign/core/Layout';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TopNav, TopNavHeading} from '@astryxdesign/core/TopNav';
import {MoonIcon, PlayIcon, StopIcon, SunIcon} from '@heroicons/react/24/outline';

type Mode = 'light' | 'dark';
type Variant = 'success' | 'warning' | 'error' | 'accent' | 'neutral';

// 状態は StatusDot と文言で示す。色だけに頼らない
function Status({variant, label}: {variant: Variant; label: string}) {
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={variant} label={label} isPulsing={variant === 'accent'} />
      <Text type="supporting" color="secondary">
        {label}
      </Text>
    </HStack>
  );
}

// ロゴはテーマに合わせて切り替える。public/ に logo.svg (ライト用) と logo_dark.svg (ダーク用) を置く
function Header({mode, onToggleMode, status}: {mode: Mode; onToggleMode: () => void; status: {variant: Variant; label: string}}) {
  return (
    <TopNav
      label="<アプリ名>"
      heading={
        <TopNavHeading
          logo={
            <img
              src={mode === 'dark' ? '/logo_dark.svg' : '/logo.svg'}
              alt="TechnoTUT"
              style={{height: 'calc(var(--size-element-lg) * 4 / 3)', width: 'auto', maxWidth: 'none'}}
            />
          }
          heading="<アプリ名>"
          subheading="<英字の副題>"
        />
      }
      endContent={
        <HStack gap={4} vAlign="center">
          <Status {...status} />
          <Button
            label={mode === 'dark' ? 'ライトモードにする' : 'ダークモードにする'}
            variant="ghost"
            isIconOnly
            icon={<Icon icon={mode === 'dark' ? SunIcon : MoonIcon} size="md" />}
            onClick={onToggleMode}
          />
        </HStack>
      }
    />
  );
}

// カードは見出し・状態・内容を VStack gap={4} で縦に並べる
function ControlCard({isActive, error}: {isActive: boolean; error: string | null}) {
  return (
    <Card>
      <VStack gap={4}>
        <Heading level={4} accessibilityLevel={2}>
          操作
        </Heading>
        {/* 入力欄: Selector・NumberInput などに label と description を付ける */}
        <HStack gap={2}>
          <Button label="開始" variant="primary" icon={<Icon icon={PlayIcon} size="sm" />} isDisabled={isActive} />
          <Button label="中止" variant="destructive" icon={<Icon icon={StopIcon} size="sm" />} isDisabled={!isActive} />
        </HStack>
        {error && <Banner status="error" title={error} />}
      </VStack>
    </Card>
  );
}

function ProgressCard() {
  return (
    <Card>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={4} accessibilityLevel={2}>
            進捗
          </Heading>
          <Status variant="neutral" label="待機中" />
        </HStack>
        <MetadataList>
          <MetadataListItem label="<項目>">-</MetadataListItem>
        </MetadataList>
      </VStack>
    </Card>
  );
}

export default function App({mode, onToggleMode}: {mode: Mode; onToggleMode: () => void}) {
  const isConnected = true; // 実際にはサーバーとの接続状態
  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider>
          <Header
            mode={mode}
            onToggleMode={onToggleMode}
            status={isConnected ? {variant: 'success', label: '接続中'} : {variant: 'error', label: '未接続'}}
          />
        </LayoutHeader>
      }
      start={
        <LayoutPanel width={380} padding={6} label="操作と進捗">
          <VStack gap={4}>
            <ControlCard isActive={false} error={null} />
            <ProgressCard />
          </VStack>
        </LayoutPanel>
      }
      content={
        <LayoutContent role="main" padding={6}>
          <VStack gap={4}>
            {/* 接続が切れたときなどは、本文の先頭に Banner で知らせる */}
            {!isConnected && <Banner status="error" title="サーバーとの接続が切れました。再接続しています…" />}
            <Card>
              <VStack gap={4}>
                <HStack hAlign="between" vAlign="center">
                  <Heading level={4} accessibilityLevel={2}>
                    {'<見出し>'}
                  </Heading>
                  <Text type="supporting" color="secondary">
                    {'<単位などの補足>'}
                  </Text>
                </HStack>
                {/* グラフなどの本文 */}
              </VStack>
            </Card>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
