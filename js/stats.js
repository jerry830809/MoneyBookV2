// 分析頁：目前只有導覽列與設定檢查
import { renderNavbar, requireSettings } from './common.js';

if (requireSettings()) {
  renderNavbar('stats');
}
