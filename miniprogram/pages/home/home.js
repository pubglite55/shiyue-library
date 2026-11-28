const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();

Page({
  data: {
    statusBarHeight: windowInfo.statusBarHeight || 20,
    books: [
      { title: "围城", author: "钱锺书", category: "文学", color: "#6E6248", available: 3 },
      { title: "万历十五年", author: "黄仁宇", category: "历史", color: "#A2482F", available: 4 },
      { title: "万物简史", author: "比尔·布莱森", category: "科学", color: "#4B5D5C", available: 3 },
      { title: "上帝掷骰子吗", author: "曹天元", category: "科学", color: "#6B4553", available: 2 },
    ],
  },

  replay() {
    wx.reLaunch({ url: "/pages/launch/launch" });
  },

  notReady() {
    wx.showToast({ title: "原型页面：接口将在后续接入", icon: "none" });
  },
});
