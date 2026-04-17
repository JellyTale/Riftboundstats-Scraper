// ==UserScript==
// @name         Riftboundstats Deck Scraper
// @namespace    http://tampermonkey.net/
// @version      1.2
// @description  Scrape deck data from Riftbound Stats
// @author       Liam Jacobs
// @match        https://www.riftboundstats.com/decks/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const button = document.createElement('button');
    button.textContent = 'Scrape';
    button.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 99999;
    padding: 10px 20px;
    background: #6366f1;
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;
    button.addEventListener('mouseenter', () => button.style.background = '#4f46e5');
    button.addEventListener('mouseleave', () => button.style.background = '#6366f1');
    document.body.appendChild(button);

    const GRID_SELECTORS = [
        'div.grid.grid-cols-4.sm\\:grid-cols-4.md\\:grid-cols-5.lg\\:grid-cols-6.xl\\:grid-cols-7',
        'div.grid.gap-2.sm\\:gap-3.md\\:gap-4',
        'div.grid.gap-2',
        'div.grid.gap-3',
        'div.grid.gap-4'
    ];

    async function processDeck() {
        button.textContent = 'Scraping...';
        button.disabled = true;
        button.style.background = '#4b5563';

        let tournamentName = "Tournament not found";
        let placement = "Placement not found";
        let legend = "Legend not found";
        let champions = [];
        let battlefields = [];
        let runes = [];
        let mainDeckCards = [];

        function addOrAccumulate(arr, name, count) {
            const existing = arr.find(c => c.name === name);
            if (existing) existing.count += count;
            else arr.push({ name, count });
        }

        const tournamentEl = document.querySelector('div.text-sm.text-gray-300.font-medium.line-clamp-2.mb-2');
        if (tournamentEl) tournamentName = tournamentEl.textContent.trim();

        let foundPlacement = false;

        let placementEl = document.querySelector('div.bg-yellow-500');
        if (placementEl) {
            const match = placementEl.textContent.match(/(\d+)\//);
            if (match) placement = match[1];
            foundPlacement = true;
        }

        if (!foundPlacement) {
            placementEl = document.querySelector('div.bg-amber-600');
            if (placementEl) {
                const match = placementEl.textContent.match(/(\d+)\//);
                if (match) placement = match[1];
                foundPlacement = true;
            }
        }

        if (!foundPlacement) {
            placementEl = document.querySelector('div.bg-gray-400');
            if (placementEl) {
                const match = placementEl.textContent.match(/(\d+)\//);
                if (match) placement = match[1];
                foundPlacement = true;
            }
        }

        if (!foundPlacement) {
            placementEl = document.querySelector('div.bg-blue-500');
            if (placementEl) {
                const match = placementEl.textContent.match(/(\d+)\//);
                if (match) placement = match[1];
                foundPlacement = true;
            }
        }

        if (!foundPlacement) {
            placementEl = document.querySelector('div.border-surface-light, div.bg-surface-light');
            if (placementEl) {
                const match = placementEl.textContent.match(/(\d+)\//);
                if (match) placement = match[1];
                foundPlacement = true;
            }
        }

        const legendEl = document.querySelector('span.text-primary-400.font-semibold');
        if (legendEl) legend = legendEl.textContent.trim();

        let allCardItems = [];
        GRID_SELECTORS.forEach(selector => {
            document.querySelectorAll(selector).forEach(grid => {
                allCardItems = allCardItems.concat(Array.from(grid.children));
            });
        });
        allCardItems = [...new Set(allCardItems)];

        function getCardType() {
            const tags = document.querySelectorAll('span.inline-flex.items-center.px-2\\.5.py-0\\.5.rounded-full.text-xs.font-semibold.bg-primary-500\\/20.text-primary-400.border.border-primary-500\\/30');
            for (const tag of tags) {
                const text = tag.textContent.trim().toLowerCase();
                if (text.includes('battlefield')) return 'battlefield';
                if (text.includes('rune')) return 'rune';
            }
            if (document.body.textContent.includes('Champion Unit')) return 'champion';
            return 'main';
        }

        async function processItem(index) {
            if (index >= allCardItems.length) {

                // ===== OUTPUT FORMAT =====

                const legendLine = `${1} ${legend}`;

                const mainDeckLines = mainDeckCards
                    .map(c => `${c.count} ${c.name}`)
                    .join('\n');

                const championLines = champions
                    .map(c => `${c.count} ${c.name}`)
                    .join('\n');

                const battlefieldLines = battlefields
                    .map(b => `${b.count || 1} ${b.name}`)
                    .join('\n');

                const runeLines = runes
                    .map(r => `${r.count} ${r.name}`)
                    .join('\n');

                const lines = [
                    legendLine,
                    '',
                    mainDeckLines,
                    championLines,
                    '',
                    battlefieldLines,
                    '',
                    runeLines
                ].join('\n');

                const filename = `${placement} - ${tournamentName}.txt`;
                const blob = new Blob([lines], { type: 'text/plain' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = filename;
                a.click();

                button.textContent = 'Scrape';
                button.disabled = false;
                button.style.background = '#6366f1';
                return;
            }

            const item = allCardItems[index];
            let count = 1;
            const badge = item.querySelector('div.absolute.-top-2.-right-2.bg-primary-500');
            if (badge) count = parseInt(badge.textContent.trim()) || 1;

            item.scrollIntoView({ behavior: 'smooth', block: 'center' });
            item.click();
            item.querySelectorAll('img, .group, div.relative, [role="button"], .cursor-pointer').forEach(el => el.click());

            let cardName = "Name not found";
            let cardType = 'main';
            for (let i = 0; i < 15; i++) {
                const header = document.querySelector('div.sticky.top-0.bg-surface-dark\\/95');
                if (header) {
                    const nameEl = header.querySelector('h1, h2, .text-2xl, .text-xl, strong, .font-bold') ||
                        header.querySelector('div.text-white, span.text-white');
                    if (nameEl) {
                        cardName = nameEl.textContent.trim();
                        cardType = getCardType();
                        break;
                    }
                }
                await new Promise(r => setTimeout(r, 50));
            }

            if (cardType === 'champion') {
                addOrAccumulate(champions, cardName, count);
            } else if (cardType === 'battlefield') {
                addOrAccumulate(battlefields, cardName, count);
            } else if (cardType === 'rune') {
                // DO NOT accumulate runes
                runes.push({ name: cardName, count });
            } else {
                addOrAccumulate(mainDeckCards, cardName, count);
            }

            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            const closeSelectors = ['button[aria-label*="Close"]', 'button[aria-label*="close"]', '.close', '[data-close]', 'button svg'];
            for (const sel of closeSelectors) {
                const btn = document.querySelector(sel);
                if (btn && typeof btn.click === 'function') btn.click();
            }

            button.textContent = `Scraping... (${index + 1}/${allCardItems.length})`;
            await new Promise(r => setTimeout(r, 10));
            processItem(index + 1);
        }

        processItem(0);
    }

    button.addEventListener('click', processDeck);
})();