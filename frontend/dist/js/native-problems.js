// Structured errors from the desktop host. Only the catalog is translated.
// User content, paths, system codes and successful return values stay data.
import { tr, colon } from './locale-core.js';

export const nativeMessages = Object.freeze({
  "file.type": "不支持的文件类型",
  "file.grant": "请通过“打开文件”重新选择此文件，以授权读取",
  "file.largeSave": "文档超过 64 MiB，无法保存。请分成多个文档后重试。",
  "file.exportLarge": "导出内容过大，请降低分辨率或分批导出。",
  "file.metadata": "保存路径或版本信息无效。请重新打开文件或另存为副本。",
  "file.utf8": "OpenDraw 文档必须使用 UTF-8 文本",
  "file.folder": "这是一个文件夹",
  "file.largeOpen": "文件超过 64 MiB，无法打开",
  "file.encoding": "无法确认文件编码，或文本编码已损坏。请先在原程序中另存为 UTF-8，或带 BOM 的 UTF-16 后再打开。",
  "file.text": "文档必须为文本",
  "file.extension": "原生文档须使用 .chemdoc 扩展名",
  "window.ready": "窗口尚未初始化完成，请稍后重试",
  "file.filename": "请输入有效文件名，并使用所选格式的扩展名",
  "file.readback": "文件已写入，但回读未通过。请保留当前图稿并另存副本。",
  "file.regular": "请选择普通文件名",
  "file.exportExtension": "当前保存格式为 {0}，请使用对应扩展名，或在“导出”中选择所需格式",
  "file.inTab": "该文件已在其他标签页打开。请切换到对应标签页保存，或另存为新文件。",
  "pubchem.redirect": "PubChem 请求被重定向到其他地址，已停止访问",
  "pubchem.address": "不支持的地址",
  "pubchem.connect": "无法连接 PubChem",
  "pubchem.noMatch": "PubChem 未找到匹配的化合物名称",
  "pubchem.status": "PubChem 返回 HTTP {0}",
  "pubchem.large": "PubChem 返回的数据过大",
  "copy.picture": "没有可复制的图片",
  "office.standalone": "请在独立运行的 OpenDraw 窗口中更改 Office 注册",
  "clipboard.busy": "剪贴板正被其他程序占用，请稍后再试",
  "clipboard.empty": "没有可复制的内容",
  "clipboard.charset": "剪贴板内容含无效字符",
  "clipboard.large": "剪贴板内容过大，请缩小选区",
  "clipboard.register": "无法注册可编辑结构的剪贴板格式",
  "clipboard.window": "无法初始化剪贴板窗口",
  "clipboard.update": "无法更新剪贴板，请稍后重试",
  "clipboard.structure": "无法将可编辑结构写入剪贴板",
  "clipboard.text": "无法将文字写入剪贴板",
  "clipboard.nothing": "没有内容可复制",
  "clipboard.read": "无法读取剪贴板内容",
  "clipboard.size": "剪贴板数据为空或过大，请缩小选区",
  "clipboard.access": "无法访问剪贴板内容",
  "clipboard.encoding": "剪贴板中的结构数据过大或编码无效",
  "app.path": "程序路径无效",
  "fileType.select": "请选择支持的文件类型",
  "fileType.unsupported": "无法关联文件类型“{0}”",
  "fileType.standalone": "请在独立的 OpenDraw 窗口设置默认应用",
  "fileType.admin": "为所有用户登记需要管理员权限，请用管理员权限启动 OpenDraw 后重试",
  "fileType.changed": "注册值在读取期间发生变化",
  "fileType.read": "无法读取文件类型注册",
  "fileType.restoreMismatch": "恢复核对不一致",
  "fileType.restore": "注册失败，部分注册值未能恢复",
  "fileType.restored": "注册失败，原有注册值已恢复",
  "fileType.mismatch": "注册写入核对不一致",
  "fileType.confirm": "无法确认默认应用（{0}）",
  "fileType.longPath": "默认应用路径过长",
  "fileType.query": "无法检查用户默认应用",
  "fileType.queryStatus": "无法检查用户默认应用（{0}）",
  "fileType.userStatus": "无法确认用户默认应用（{0}）",
  "fileType.settings": "无法打开 Windows 默认应用设置",
  "copy.unavailable": "没有可用的图片",
  "office.noData": "没有数据",
  "office.streamSize": "{0} 太大",
  "office.envelopeSize": "绘图封装后太大",
  "office.imageSize": "图片太大",
  "office.window": "无法打开 Office 编辑窗口",
  "office.closedThread": "Office 编辑会话已结束",
  "office.notify": "无法通知 Office 更新对象",
  "app.internal": "内部错误",
  "office.verify": "无法核对双击编辑关联，请重新检查后停用",
  "drawing.large": "绘图太大",
  "drawing.json": "结构数据不是有效的 JSON",
  "drawing.emf": "图片不是有效的 EMF",
  "drawing.read": "对象中的结构数据无法读取",
  "office.restoreMismatch": "恢复后与原设置不一致",
  "office.quotedPath": "程序路径中有引号，无法启用",
  "office.account": "OpenDraw 正以另一个 Windows 账户运行，启用不会对当前登录的用户生效。请直接双击运行 OpenDraw（不要以管理员身份运行）再启用。",
  "registration.identity": "无法确认与当前桌面使用同一账户。请用当前登录账户重新启动 OpenDraw。",
  "registration.location": "无法确认程序所在位置受保护。请将程序安装到本机受保护的目录，或仅为当前用户登记。",
  "action.cancelled": "已取消",
  "office.elevate": "无法以管理员身份运行",
  "office.elevateTimeout": "等待管理员程序完成超时，请稍后重新检查关联",
  "office.exit": "移除全电脑关联失败（退出码 {0}）",
  "action.retry": "没有完成，请再试一次",
  "object.closing": "对象已经关闭或正在关闭",
  "object.session": "无法验证此次编辑，请检查对象是否仍在文档中打开",
  "object.stale": "对象已有更新，未写回旧版本",
  "object.closed": "对象已经关闭",
  "object.newer": "对象已提交较新的修改",
  "object.busy": "正在写回文档，请稍后再试",
  "object.unlinked": "未连接到文档，无法更新对象",
  "object.saving": "文档正在完成保存，请稍后更新",
  "object.none": "没有正在编辑的对象",
  "recovery.id": "无效的备份编号",
  "recovery.missing": "备份不存在",
  "recovery.quota": "恢复空间不足，未更新备份。请另存当前图稿，或检查恢复列表。",
  "recovery.invalid": "备份无效",
  "file.changed": "磁盘上的文档已修改或删除。请用新的文件名另存为副本以保留当前修改。如需查看磁盘版本，可先保存副本再重新打开原文件。",
  "file.wait": "等待其他 OpenDraw 窗口完成操作超时，请稍后再试",
  "file.lock": "无法锁定文档（{0}），请稍后重试",
  "fileType.unknown": "尚未确认用户默认选择",
  "office.register": "未能更新双击编辑设置。",
  "office.readPrevious": "无法读取原设置。",
  "office.restore": "更新失败，原设置未能完全恢复。",
  "office.read": "无法读取双击编辑设置，请稍后重试。",
  "office.busy": "对方程序正忙，可能开着对话框。请稍后再试。",
  "office.disconnected": "对方程序已断开连接。",
  "office.hresult": "操作失败（{0}）",
  "probe.notRegistered": "没有登记",
  "probe.failed": "登记的程序没能启动",
  "probe.missing": "登记的程序不存在",
  "probe.denied": "没有权限启动登记的程序",
  "probe.unusable": "登记的程序无法运行",
  "probe.unsupported": "登记的程序不提供这类对象",
  "probe.hresult": "启动失败（{0}）",
  "probe.pending": "上一次检查还没有结束",
  "probe.file": "无法创建检查文件",
  "probe.guard": "无法建立检查程序退出保护，没有开始检查",
  "probe.start": "无法开始检查",
  "probe.abnormal": "检查程序未正常结束",
  "probe.timeout": "检查在 {0} 秒内未完成",
  "probe.incomplete": "检查程序没有返回完整结果",
  "probe.invalid": "检查结果不完整或不属于本次检查",
  "probe.end": "检查程序退出尚未确认",
  "probe.com": "无法启动 Office 连接",
  "action.timeout": "操作超时，请稍后重试。",
  "file.missing": "找不到文件或路径。",
  "file.denied": "没有访问权限，请检查文件或文件夹的权限。",
  "system.error": "系统错误（代码 {0}）",
});

export function nativeMessage(issue, level=0) {
  if (!issue || level>4 || !Object.hasOwn(nativeMessages,issue.code)) return tr('未知错误');
  const text=tr(nativeMessages[issue.code],...(Array.isArray(issue.args)?issue.args:[]));
  return issue.cause ? (/[。.]$/.test(nativeMessages[issue.code])?text.replace(/[。.]$/,''):text)+colon()+nativeMessage(issue.cause,level+1) : text;
}

export function nativeError(value) {
  if (!value || value instanceof Error || typeof value.code!=='string') return value;
  return Object.assign(new Error(nativeMessage(value)), {
    code:value.code, scope:value.scope, unchanged:value.unchanged===true
  });
}

function status(method, value) {
  if (!value || typeof value!=='object') return value;
  if (method==='FileAssociationStatus' || method==='ConfigureFileAssociations') {
    for (const item of value.Types||[]) if (item.Problem) item.Error=nativeMessage(item.Problem);
  }
  if (method==='OleStatus' || method==='OleCheck') {
    const state=method==='OleStatus'?value:value.State;
    if (state?.ReadProblem) state.ReadError=nativeMessage(state.ReadProblem);
    for (const probe of value.Probes||[]) if (probe.Problem) probe.Error=nativeMessage(probe.Problem);
  }
  return value;
}

// Intercept just the Wails boundary, including calls from recovery.js.
// Do not replace the injected object: the runtime owns its lifetime.
const bridges=new WeakMap();
export function goApp() {
  const host=window.go?.main?.App;
  if (!host) return null;
  if (!bridges.has(host)) bridges.set(host,new Proxy(host,{
    get(target, method) {
      const fn=target[method];
      if (typeof fn!=='function') return fn;
      return async (...args)=>{
        try { return status(method,await fn.apply(target,args)); }
        catch (e) { throw nativeError(e); }
      };
    }
  }));
  return bridges.get(host);
}
