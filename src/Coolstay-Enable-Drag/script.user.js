// ==UserScript==
// @name         Coolstay Enable Drag
// @version      1.0.0
// @updateDate   2026-12-17
// @description  꿀스테이 모텔, 호텔 사이트 내 드래그를 허용시킵니다.
// @author       Soobin Choi
// @match        *://pms.coolstay.co.kr/*
// @match        *://pms-hotel.coolstay.co.kr/*
// @updateURL    https://blackrussians.github.io/wings-helper/Coolstay-Enable-Drag/script.user.js
// @downloadURL  https://blackrussians.github.io/wings-helper/Coolstay-Enable-Drag/script.user.js
// @grant        none
// ==/UserScript==

(function() {
    const style = document.createElement('style');
    style.innerHTML = `
        * {
            -webkit-user-select: text !important;
            -moz-user-select: text !important;
            -ms-user-select: text !important;
            user-select: text !important;
        }
    `;
    document.head.appendChild(style);
})();
