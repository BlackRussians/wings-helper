// ==UserScript==
// @name         Wings PMS 깨짐 방지
// @version      1.0.0
// @author       Soobin Choi
// @description  Wings PMS 내 깨짐을 방지한다.
// @match        *://pms.sanhait.com/*
// @resource     Wings_CSS https://blackrussians.github.io/wings-helper/Fix-CSS/style.css
// @updateURL    https://blackrussians.github.io/wings-helper/Fix-CSS/style-loader.user.js
// @downloadURL  https://blackrussians.github.io/wings-helper/Fix-CSS/style-loader.user.js
// @grant        GM_addStyle
// @grant        GM_getResourceText
// ==/UserScript==

GM_addStyle(GM_getResourceText('Wings_CSS'));
