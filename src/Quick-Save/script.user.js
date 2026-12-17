// ==UserScript==
// @name         Quick Save
// @version      1.3.1
// @updateDate   2026-12-18
// @description  빠른 저장을 위한 단축키들을 추가합니다.
// @author       Soobin Choi
// @match        *://pms.sanhait.com/*
// @updateURL    https://blackrussians.github.io/wings-helper/Quick-Save/script.user.js
// @downloadURL  https://blackrussians.github.io/wings-helper/Quick-Save/script.user.js
// @grant        none
// ==/UserScript==
/**
 * - 팝업 컨테이너 내부에서만 동작
 * - Ctrl+Shift+Z : 고객명 뒤 '*' -> 비고 '후불' -> 저장 -> 확인 -> 닫기
 * - Ctrl+Shift+X : 고객명 뒤 '@' -> 비고 '후불' -> 저장 -> 확인 -> 닫기
 * - Ctrl+Shift+S : 저장 -> 확인
 * - Ctrl+Shift+D : 저장 -> 확인 -> 닫기
 */

(function () {
    if (window.top !== window.self) return;
    
    const HANDLER_KEY = '_wingsShortcutHandlerV22';
    const OBSERVER_KEY = '_wingsShortcutObserverV22';

    if (window[HANDLER_KEY]) {
        document.removeEventListener('keydown', window[HANDLER_KEY], true);
    }
    if (window[OBSERVER_KEY]) {
        clearInterval(window[OBSERVER_KEY]);
    }

    let isExecuting = false;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // SweetAlert2 동적 로드 (실패 또는 타임아웃 시 null 반환 -> alert fallback)
    const ensureSweetAlert = async (timeoutMs = 2000) => {
        if (window.Swal && typeof window.Swal.fire === 'function') {
            return window.Swal;
        }

        const existingScript = document.querySelector('script[data-wings-swal="1"]');
        if (!existingScript) {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/sweetalert2@11';
            script.async = true;
            script.dataset.wingsSwal = '1';
            document.head.appendChild(script);
        }

        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            if (window.Swal && typeof window.Swal.fire === 'function') {
                return window.Swal;
            }
            await sleep(50);
        }

        return null;
    };

    const showBlockedAlert = async (blockedWords) => {
        const swal = await ensureSweetAlert(1500);

        await swal.fire({
            icon: 'warning',
            title: '경고',
            html: `<font size='5rem'><b><font color='#4484f1'>실수 방지 모드 작동 중..</font></br><font color='#4A6B5D'>단축키 실행</font>을 <font color='red'>중단</font>합니다.</font>`,
            footer: blockedWords ? `<b><font size='4rem'>감지된 단어: <font color='#4484f1'>${blockedWords.join(', ')}</font></b></font>` : undefined,
            confirmButtonText: '확인',
            confirmButtonColor: "#736252"
        });
    };

    // 최상위 문서 + 중첩 iframe 수집
    const getAllDocuments = (rootDoc = document, acc = []) => {
        if (!rootDoc || acc.includes(rootDoc)) return acc;
        acc.push(rootDoc);
        try {
            rootDoc.querySelectorAll('iframe').forEach((iframe) => {
                try {
                    if (iframe.contentDocument) {
                        getAllDocuments(iframe.contentDocument, acc);
                    }
                } catch (e) {}
            });
        } catch (e) {}
        return acc;
    };

    const isVisible = (el) => {
        if (!el || !el.isConnected) return false;
        const win = el.ownerDocument?.defaultView;
        const style = win ? win.getComputedStyle(el) : null;
        if (!style || style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
            return false;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    };

    const getLabel = (el) => {
        if (!el) return '';
        if ((el.tagName === 'INPUT' || el.tagName === 'BUTTON') && typeof el.value === 'string' && el.value.trim()) {
            return el.value.trim();
        }
        return (el.textContent || '').trim();
    };

    // 현재 열려 있는 팝업 컨테이너들 탐색
    const getActivePopupContainers = () => {
        const docs = getAllDocuments();
        const popupSelectors = [
            '.popup_form',
            '[class*="popup"]',
            '[class*="layer"]',
            '[class*="modal"]',
            '[id*="popup"]',
            '[id*="layer"]',
            '[id*="modal"]',
            '[role="dialog"]'
        ].join(',');

        const results = [];
        for (const doc of docs) {
            try {
                const candidates = Array.from(doc.querySelectorAll(popupSelectors)).filter((el) => {
                    if (!isVisible(el)) return false;
                    const hasFormOrBtn = el.querySelector('input, textarea, select, button, a, td, th');
                    const rect = el.getBoundingClientRect();
                    return Boolean(hasFormOrBtn) && rect.width >= 180 && rect.height >= 120;
                });

                for (const pop of candidates) {
                    results.push(pop);
                }
            } catch (e) {}
        }
        return results;
    };

    // 팝업 내부에 '저장' 버튼이 있는 활성 예약 팝업 반환
    const getActiveReservationPopup = () => {
        const popups = getActivePopupContainers();
        const btnSelector = 'button, a, span, div, input, td';

        for (let i = popups.length - 1; i >= 0; i--) {
            const pop = popups[i];
            const btns = Array.from(pop.querySelectorAll(btnSelector)).filter(isVisible);
            if (btns.some((b) => getLabel(b) === '저장')) {
                return pop;
            }
        }
        return null;
    };

    const findInContainer = (container, selector, predicate) => {
        if (!container) return null;
        const els = Array.from(container.querySelectorAll(selector)).filter(isVisible);
        for (let i = els.length - 1; i >= 0; i--) {
            if (predicate(els[i])) return els[i];
        }
        return null;
    };

    const setFieldValue = (el, nextValue) => {
        if (!el) return;
        const win = el.ownerDocument?.defaultView || window;
        const proto = el.tagName === 'TEXTAREA'
            ? win.HTMLTextAreaElement?.prototype
            : win.HTMLInputElement?.prototype;
        const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;

        el.focus();
        if (descriptor && typeof descriptor.set === 'function') {
            descriptor.set.call(el, nextValue);
        } else {
            el.value = nextValue;
        }

        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.blur();
    };

    const findInputInPopupByLabel = (popup, labelText) => {
        if (!popup) return null;
        const labelCandidates = Array.from(popup.querySelectorAll('th, td, label, span, div, dt')).filter((el) => {
            if (!isVisible(el)) return false;
            const clean = (el.textContent || '')
                .replace(/\*/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            return clean === labelText || clean.startsWith(`${labelText} (`) || clean.startsWith(`${labelText}/`);
        });

        for (const labelEl of labelCandidates) {
            const row = labelEl.closest('tr') || labelEl.parentElement;
            if (row) {
                const inputs = Array.from(row.querySelectorAll('input[type="text"], input:not([type]), textarea')).filter(isVisible);
                if (inputs.length > 0) return inputs[0];
            }
            let sib = labelEl.nextElementSibling;
            while (sib) {
                const input = sib.matches?.('input[type="text"], input:not([type]), textarea')
                    ? sib
                    : sib.querySelector?.('input[type="text"], input:not([type]), textarea');
                if (input && isVisible(input)) return input;
                sib = sib.nextElementSibling;
            }
        }
        return null;
    };

    const getRemarkInput = (popup) => {
        const byLabel = findInputInPopupByLabel(popup, '비고');
        if (byLabel) return byLabel;
        return findInContainer(popup, 'textarea', () => true);
    };

    // 비고란에 포함된 제외 단어('현장', '현금', '카드', '이체') 목록 반환
    const getBlockedRemarkKeywords = (popup) => {
        const remarkInput = getRemarkInput(popup);
        if (!remarkInput) return [];
        const text = remarkInput.value || '';
        return ['현장', '현금', '카드', '이체'].filter((word) => text.includes(word));
    };

    // 고객명 뒤에 기호('*' 또는 '@') 추가
    const appendMarkToGuestName = (popup, markChar) => {
        const guestInput = findInputInPopupByLabel(popup, '고객명');
        if (!guestInput) {
            return false;
        }
        const current = guestInput.value || '';
        if (current.endsWith(markChar)) {
            return true;
        }
        const cleaned = current.replace(/[*@]+$/, '');
        const next = `${cleaned}${markChar}`;
        setFieldValue(guestInput, next);
        return true;
    };

    // 비고란 처리
    const updateRemarkField = (popup) => {
        const remarkInput = getRemarkInput(popup);
        if (!remarkInput) {
            return false;
        }

        const current = remarkInput.value || '';
        const normalizedStart = current.replace(/^(?:후불\s*)+/i, '').trimStart();

        // '총 판매가' 또는 '[총 판매가'로 시작할 때
        if (normalizedStart.startsWith('총 판매가') || normalizedStart.startsWith('[총 판매가')) {
            if (/방문\s*수단\s*:\s*VEHICLE\b|\bVEHICLE\b/i.test(current)) {
                setFieldValue(remarkInput, '후불 차량');
                return true;
            }
            if (/방문\s*수단\s*:\s*WALKING\b|\bWALKING\b/i.test(current)) {
                setFieldValue(remarkInput, '후불 도보');
                return true;
            }
            setFieldValue(remarkInput, '후불');
            return true;
        }

        // 일반 비고란: 이미 맨 앞에 '후불'이 있으면 중복 추가하지 않음
        if (/^후불(\s|$)/.test(current.trimStart())) {
            return true;
        }

        const next = current.trim().length === 0 ? '후불' : `후불 ${current}`;
        setFieldValue(remarkInput, next);
        return true;
    };

    const findConfirmButton = (popup) => {
        const btnSelector = 'button, a, span, div, input, td';
        const inPopup = findInContainer(popup, btnSelector, (el) => getLabel(el) === '확인');
        if (inPopup) return inPopup;

        const docs = getAllDocuments();
        for (const doc of docs) {
            const els = Array.from(doc.querySelectorAll(btnSelector)).filter(isVisible);
            for (let i = els.length - 1; i >= 0; i--) {
                if (getLabel(els[i]) === '확인') {
                    return els[i];
                }
            }
        }
        return null;
    };

    const findCloseButton = (popup) => {
        const btnSelector = 'button, a, span, div, input, td';
        return findInContainer(popup, btnSelector, (el) => getLabel(el) === '닫기');
    };

    // 저장 -> 확인 -> (옵션) 닫기 실행
    const runSaveSequence = (popup, shouldCloseAfterConfirm) => {
        const saveBtn = findInContainer(popup, 'button, a, span, div, input, td', (el) => getLabel(el) === '저장');
        if (!saveBtn) {
            isExecuting = false;
            return;
        }

        saveBtn.focus();
        saveBtn.click();

        let confirmAttempts = 0;
        const maxConfirmAttempts = 40;

        const confirmTimer = setInterval(() => {
            confirmAttempts++;
            const confirmBtn = findConfirmButton(popup);

            if (confirmBtn) {
                clearInterval(confirmTimer);
                setTimeout(() => {
                    confirmBtn.click();

                    if (!shouldCloseAfterConfirm) {
                        isExecuting = false;
                        return;
                    }

                    let closeAttempts = 0;
                    const maxCloseAttempts = 50;

                    const closeTimer = setInterval(() => {
                        closeAttempts++;
                        const closeBtn = findCloseButton(popup);

                        if (closeBtn) {
                            clearInterval(closeTimer);
                            setTimeout(() => {
                                closeBtn.click();
                                isExecuting = false;
                            }, 80);
                        } else if (closeAttempts >= maxCloseAttempts) {
                            clearInterval(closeTimer);
                            isExecuting = false;
                        }
                    }, 100);
                }, 100);
            } else if (confirmAttempts >= maxConfirmAttempts) {
                clearInterval(confirmTimer);
                isExecuting = false;
            }
        }, 200);
    };

    // Z / X : 고객명 기호 추가 + 비고 처리 + 저장 -> 확인 -> 닫기 (제외 단어 시 경고 후 중단)
    const executeMarkAndSave = async (markChar) => {
        if (isExecuting) return;

        const popup = getActiveReservationPopup();
        if (!popup) return;

        const blockedWords = getBlockedRemarkKeywords(popup);
        if (blockedWords.length > 0) {
            isExecuting = true;
            try {
                await showBlockedAlert(blockedWords);
            } finally {
                setTimeout(() => {
                    isExecuting = false;
                }, 200);
            }
            return;
        }

        isExecuting = true;
        const lockSafetyTimer = setTimeout(() => {
            isExecuting = false;
        }, 9000);

        appendMarkToGuestName(popup, markChar);
        updateRemarkField(popup);

        setTimeout(() => {
            clearTimeout(lockSafetyTimer);
            runSaveSequence(popup, true);
        }, 80);
    };

    // S / D : 비고란 예외 단어 여부와 무관하게 저장 -> 확인 (D는 닫기까지)
    const executeSaveOnly = (shouldCloseAfterConfirm) => {
        if (isExecuting) return;

        const popup = getActiveReservationPopup();
        if (!popup) return;

        isExecuting = true;
        const lockSafetyTimer = setTimeout(() => {
            isExecuting = false;
        }, 9000);

        clearTimeout(lockSafetyTimer);
        runSaveSequence(popup, shouldCloseAfterConfirm);
    };

    const handler = (event) => {
        if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return;
        const keyUpper = (event.key || '').toUpperCase();

        if (!['Z', 'X', 'S', 'D'].includes(keyUpper)) return;
        if (!getActiveReservationPopup()) return;

        event.preventDefault();
        event.stopPropagation();

        if (keyUpper === 'Z') {
            executeMarkAndSave('*');
        } else if (keyUpper === 'X') {
            executeMarkAndSave('@');
        } else if (keyUpper === 'S') {
            executeSaveOnly(false);
        } else if (keyUpper === 'D') {
            executeSaveOnly(true);
        }
    };

    window[HANDLER_KEY] = handler;

    const bindAllDocuments = () => {
        for (const doc of getAllDocuments()) {
            try {
                doc.removeEventListener('keydown', handler, true);
                doc.addEventListener('keydown', handler, true);
            } catch (e) {}
        }
    };

    bindAllDocuments();
    window[OBSERVER_KEY] = setInterval(bindAllDocuments, 1000);
})();
