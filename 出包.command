#!/bin/bash
# Q07 管理助手 · 一键生成 iOS 工程并打开 Xcode
# 用法：在 Mac 上双击本文件；若提示"无法打开"，右键 → 打开 → 仍要打开
set -e
cd "$(dirname "$0")"

echo "=============================================="
echo "  Q07 管理助手 · iOS 出包"
echo "=============================================="

# 1) 检查 node
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "[x] 没装 Node.js。去 https://nodejs.org 下 20 LTS 版装完再双击本文件。"
  echo ""
  read -n 1 -s -r -p "按任意键关闭…"
  exit 1
fi
echo "[1/5] Node 版本：$(node -v)"

# 2) 装依赖
echo "[2/5] 安装 Capacitor 依赖（首次 1-3 分钟，需要联网）…"
npm install --no-fund --no-audit

# 3) 生成 iOS 工程
echo "[3/5] 生成 iOS 工程…"
if [ ! -d "ios" ]; then
  npx cap add ios
fi
npx cap sync ios

# 4) 写入 ATS（允许 http 接口）与中文显示名
PLIST="ios/App/App/Info.plist"
if [ -f "$PLIST" ]; then
  echo "[4/5] 打开 http 接口白名单 + 中文名…"
  /usr/libexec/PlistBuddy -c "Delete :NSAppTransportSecurity" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsArbitraryLoads bool true" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName Q07管理助手" "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string Q07管理助手" "$PLIST" 2>/dev/null || true
fi

# 5) 生成 App 图标和启动图（有 resources/icon.png 才做）
echo "[5/5] 生成 App 图标与启动图…"
if [ -f "resources/icon.png" ]; then
  npm i -D @capacitor/assets >/dev/null 2>&1 || true
  npx capacitor-assets generate --ios >/dev/null 2>&1 || echo "  (图标自动生成失败，可在 Xcode 里手动拖 icon.png)"
fi

echo ""
echo "=============================================="
echo "  完成。接下来在 Xcode 里做 3 步："
echo "   1. 左侧点 App → Signing & Capabilities → Team 选你的 Apple ID"
echo "      （没有就 Add an Account 登录，免费即可）"
echo "   2. Bundle Identifier 保持 com.q07.admin，冲突就加后缀"
echo "   3. 顶部选你的 iPhone → 点 ▶ Run"
echo ""
echo "  要 ipa 文件：Product → Archive → Organizer 里 Distribute App"
echo "               → Development → Export → 得到 .ipa"
echo "=============================================="
open ios/App/App.xcworkspace
