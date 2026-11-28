const AUTO_ENTER_MS = 3000;
const LEAVE_MS = 340;
const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();

Page({
  data: {
    leaving: false,
    statusBarHeight: windowInfo.statusBarHeight || 20,
  },

  onLoad() {
    this.autoTimer = setTimeout(() => this.enter(), AUTO_ENTER_MS);
  },

  onUnload() {
    clearTimeout(this.autoTimer);
    clearTimeout(this.leaveTimer);
  },

  enter() {
    if (this.leaving) return;
    this.leaving = true;
    clearTimeout(this.autoTimer);
    this.setData({ leaving: true });
    this.leaveTimer = setTimeout(() => {
      wx.reLaunch({ url: "/pages/home/home" });
    }, LEAVE_MS);
  },
});
