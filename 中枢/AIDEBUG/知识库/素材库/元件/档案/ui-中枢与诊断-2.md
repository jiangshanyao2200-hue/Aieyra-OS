# 界面 · 中枢与诊断 · 2

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## map.css

`中枢/AIDEBUG/map.css`

产品与共享层 · 原登记消费 token.glass、ctrl.composer、id.chat-column、box.topbar-glass · 直接引用 hub-window.html、index.html

```text
445.1　样式 .hub-scene .hv-stage:is([data-scene],[data-compact])
446.1　样式 .hub-scene .hv-stage[inert] .hv-demo-box:not(:empty)+.hv-demo-state, .hub-scene .hv-stage[inert] .hv-paste-token-hint, :is(.hub-scene,.hub-readout-demo) [data-component="box.infinite-canvas"][inert] .can…
449.1　样式 .hub-scene .hv-stage[inert] .hv-demo-box
450.1　样式 .hub-page-cover
451.1　样式 .hub-page-cover span
454.1　样式 .hub-bank-overview
455.1　样式 .hub-bank-overview .hub-page-cover
456.1　样式 .hub-bank-overview .hub-page-cover span
457.1　样式 .hub-bank-overview .hub-brief-links
458.1　样式 .hub-bank-overview .hub-linked
459.1　样式 .hub-bank-files
460.1　样式 .hub-bank-files h3
461.1　样式 .hub-bank-files ol
462.1　样式 .hub-bank-files li
466.1　样式 .hub-bank-files li+li
467.1　样式 .hub-bank-path
468.1　样式 .hub-bank-path strong
469.1　样式 .hub-bank-path small
470.1　样式 .hub-bank-lines
471.1　条件或定义 @container(max-width:430px)
472.2　样式 .hub-bank-overview .hub-brief-links
473.2　样式 .hub-bank-files li
474.2　样式 .hub-bank-overview .hub-page-cover
475.2　样式 .hub-bank-overview .hub-page-cover span
477.1　样式 .hub-page-cover svg,.hub-peer svg
478.1　样式 .hub-peer svg
479.1　样式 .hub-linked
480.1　样式 .hub-linked h3
481.1　样式 .hub-brief-links
482.1　样式 .hub-peer
483.1　样式 .hub-peer[data-state=fail]
484.1　样式 .hub-inline-facts
486.1　样式 .hub-inline-facts>div
487.1　样式 .hub-inline-facts small
488.1　样式 .hub-inline-facts strong
489.1　样式 .hub-inline-facts [data-tone=watch] strong
490.1　样式 .hub-inline-facts [data-tone=bad] strong
491.1　条件或定义 @container (max-width:390px)
491.30　样式 .hub-linked
491.63　样式 .hub-inline-facts
492.1　样式 .hub-node-detail .hub-doc-view::selection,.hub-node-detail .hub-doc-view *::selection
493.1　样式 .hub-workbench[data-moving] .hub-block-head,.hub-workbench[data-moving] .hub-card-name
494.1　样式 .hub-block-head .hub-block-title
498.1　样式 .hub-node-metrics,.hub-stat,.hub-head-actions
499.1　样式 .hub-node-metrics
500.1　样式 .hub-stat
501.1　样式 .hub-stat b
502.1　样式 .hub-health
503.1　样式 :is(.hub-workbench,.hub-readout)[data-state=unknown] .hub-health
504.1　样式 :is(.hub-workbench,.hub-readout):is([data-state=reference],[data-state=uncovered]) .hub-health
505.1　样式 :is(.hub-workbench,.hub-readout)[data-state=changed] .hub-health
506.1　样式 :is(.hub-workbench,.hub-readout)[data-state=previousFailure] .hub-health
507.1　样式 :is(.hub-workbench,.hub-readout)[data-state=partial] .hub-health
508.1　样式 :is(.hub-workbench,.hub-readout):is([data-state=pass],[data-state=observed]) .hub-health
509.1　样式 :is(.hub-workbench,.hub-readout):is([data-state=fail],[data-state=broken]) .hub-health
510.1　样式 :is(.hub-workbench,.hub-readout):is([data-state=expired],[data-state=blocked],[data-state=notice]) .hub-health
511.1　条件或定义 @container(max-width:340px)
511.29　样式 .hub-health b
512.1　样式 .hub-node-detail #hub-score-ring[data-empty] b
513.1　样式 .hub-node-detail .hub-stat b::after
514.1　样式 .hub-node-detail #hub-performance b::after
515.1　样式 .hub-node-detail #hub-lines b::after
516.1　样式 .hub-node-detail #hub-team b::after
517.1　样式 .hub-node-detail #hub-team[data-growth] b::after
518.1　样式 .hub-node-detail #hub-proof b::after
519.1　样式 .hub-health i
520.1　样式 .hub-stat svg,.hub-head-action svg
521.1　样式 #hub-score-ring svg
522.1　样式 .hub-ring-fg,#hub-io-in,#hub-io-out
523.1　样式 #hub-score-ring[data-empty] svg
524.1　样式 #hub-score-ring[data-empty] .hub-ring-fg
525.1　样式 #hub-io svg
526.1　样式 #hub-io-in
527.1　样式 #hub-io-out
528.1　样式 #hub-performance svg
529.1　样式 #hub-performance[data-single] svg
530.1　样式 #hub-performance[data-single] polyline,#hub-performance:not([data-single]) path
531.1　样式 #hub-proof svg
532.1　样式 #hub-team svg
533.1　样式 #hub-catalog svg
534.1　样式 #hub-catalog[data-type=links] path:first-child,#hub-catalog[data-type=items] path:last-child
535.1　样式 #hub-lines svg
536.1　条件或定义 @container (max-width:740px)
537.2　样式 .hub-stat
538.2　样式 .hub-stat svg
542.1　条件或定义 @container(max-width:585px)
543.2　样式 .hub-node-metrics:has(#hub-team:not([hidden]),#hub-proof:not([hidden]),#hub-lines:not([hidden])) #hub-performance
545.1　条件或定义 @container(max-width:480px)
546.2　样式 .hub-node-metrics:has(#hub-team:not([hidden]),#hub-catalog:not([hidden]),#hub-lines:not([hidden])) #hub-proof
547.2　样式 #hub-performance
549.1　条件或定义 @container(max-width:390px)
550.2　样式 #hub-proof,#hub-lines
551.2　样式 .hub-node-metrics:has(#hub-team:not([hidden]),#hub-health:not([hidden])) #hub-io
553.1　条件或定义 @container (max-width:610px)
554.2　样式 .hub-stat
555.2　样式 .hub-stat b
557.1　条件或定义 @container (max-width:555px)
558.2　样式 .hub-node-metrics
559.2　样式 #hub-performance svg
561.1　条件或定义 @container (max-width:490px)
562.2　样式 #hub-catalog
564.1　条件或定义 @container (max-width:275px)
565.2　样式 #hub-score-ring svg,.hub-node-metrics:has(#hub-score-ring:not([data-empty],[hidden])) #hub-io
567.1　条件或定义 @media(prefers-reduced-motion:reduce)
567.39　样式 .hub-stat svg *
568.1　样式 .reduce-motion .hub-stat svg *
571.1　样式 .hub-glass-box
580.1　样式 .hub-doc-view
586.1　样式 .hub-reading
587.1　样式 .hub-reading.markdown>:is(p,blockquote,.md-code-block,.markdown-table),.hub-reading.markdown>:is(ul,ol)>li>p
588.1　样式 .hub-reading.markdown .hub-quantity
589.1　条件或定义 @layer selection
589.18　样式 .hub-reading.markdown .hub-quantity
590.1　样式 .hub-reading.markdown :is(h1,h2,h3,h4,h5,h6,th,td>span)
591.1　样式 .hub-reading.markdown :is(p,li,blockquote)
592.1　样式 .hub-reading.markdown h1,.hub-reading.markdown h2,.hub-reading.markdown h3,.hub-reading.markdown h4
593.1　样式 .hub-reading.markdown h1:first-child,.hub-reading.markdown h2:first-child
594.1　样式 .hub-reading.markdown h1
595.1　样式 .hub-reading.markdown h2
596.1　样式 .hub-reading.markdown h3
597.1　样式 .hub-reading.markdown blockquote
598.1　样式 .hub-reading.markdown .markdown-table
599.1　样式 .hub-reading.markdown table
602.1　样式 .hub-reading.markdown :is(td,th)
603.1　条件或定义 @container(max-width:530px)
604.2　样式 .hub-reading.markdown .hub-readable-table
604.44　变量 --hub-table-layout　block
604.69　变量 --hub-cell-layout　grid
604.92　变量 --hub-heading　none
605.2　样式 .hub-reading.markdown .hub-readable-table td:before
607.1　样式 .hub-reading.markdown .hub-wide-table
607.39　变量 --hub-table-layout　block
607.64　变量 --hub-cell-layout　grid
607.87　变量 --hub-heading　none
608.1　样式 .hub-reading.markdown .hub-wide-table td:before
609.1　样式 .hub-reading.markdown .hub-readable-table thead
610.1　样式 .hub-reading.markdown .hub-readable-table table
611.1　样式 .hub-reading.markdown .hub-readable-table tbody
612.1　样式 .hub-reading.markdown .hub-readable-table tr
613.1　样式 .hub-reading.markdown .hub-readable-table td
614.1　样式 .hub-reading.markdown .hub-readable-table td:before
615.1　样式 .hub-reading.markdown .hub-readable-table td>span
616.1　样式 .hub-reading.markdown .hub-readable-table td code
617.1　条件或定义 @container(max-width:400px)
618.2　样式 .hub-reading.markdown .hub-readable-table td
619.2　样式 .hub-reading.markdown .hub-readable-table td>span
621.1　样式 .hub-reading.markdown th,.hub-reading.markdown td
622.1　样式 .hub-reading.markdown th
623.1　样式 .hub-reading.markdown .md-code-block
624.1　样式 .hub-reading.markdown .markdown-code-caption
625.1　样式 .hub-reading.markdown pre
626.1　样式 .hub-reading.markdown code
627.1　样式 .hub-reading.markdown pre code
628.1　样式 .hub-reading.markdown[data-material] :is(pre,pre code)
631.1　样式 .hub-reading[data-material] .md-code-block
632.1　样式 .hub-material-report
633.1　样式 .hub-material-report h3
634.1　样式 .hub-material-report p
635.1　样式 .hub-material-report
636.1　样式 .hub-material-report h3
637.1　样式 .hub-material-report h3::after
638.1　样式 .hub-material-report h3 small,.hub-material-report .hub-shelf-total
639.1　样式 .hub-material-report .hub-shelf-total
640.1　样式 .hub-shelf-motion,.hub-shelf-components
641.1　样式 .hub-shelf-row
642.1　样式 .hub-shelf-row strong
643.1　样式 .hub-shelf-row span
644.1　样式 .hub-shelf-row>span
645.1　样式 .hub-shelf-templates .hub-shelf-row
646.1　样式 .hub-shelf-templates .hub-shelf-row+.hub-shelf-row
647.1　条件或定义 @container (min-width:480px)
648.2　样式 .hub-shelf-templates .hub-shelf-row
650.1　样式 .hub-material-report .hub-shelf-demo
651.1　样式 .hub-material-report .hub-shelf-demo:is([data-sample^="box."],[data-sample^="id."],[data-sample="ctrl.dialog-input"])
652.1　样式 .hub-material-report .hub-shelf-demo .hv-stage
653.1　样式 .hub-material-report .hub-shelf-demo .hv-demo-box
654.1　样式 .hub-brief:has(>.hub-material-report) .hv-catalog
655.1　样式 .hub-brief:has(>.hub-material-report) .hv-stage
656.1　样式 .hub-brief:has(>.hub-material-report) .hub-brief-fact:empty
657.1　样式 .hub-readout .hub-readout-direct
659.1　样式 .hub-facts
661.1　样式 .hub-facts span
662.1　样式 .hub-node-ratings
663.1　样式 .hub-node-ratings .hub-facts
665.1　样式 .hub-node-ratings span:first-child
666.1　样式 .hub-node-ratings span:nth-child(2)
667.1　样式 .hub-module-details
668.1　样式 .hub-module-details p
669.1　样式 .hub-node-detail :is(.hub-page-cover strong,.hub-inline-facts,.hv-heading,.hv-ledger,.hv-kpi,.hv-group,.hv-pipe-step,.hv-bar-label,.hv-bar-num,.hv-demo-state,.hv-sample-caption)
672.1　样式 .hub-node-detail .hv-bar-label
673.1　样式 .hub-node-detail .hv-bar-num
674.1　样式 .hub-node-detail .hv-pipe-step
675.1　样式 .hub-node-detail .hv-pipe
676.1　条件或定义 @container hv-panel (width < 29em)
677.2　样式 .hub-node-detail .hv-bar-row
678.2　样式 .hub-node-detail .hv-bar-track
682.1　样式 .hv-stage
683.1　样式 .hv-stage[data-scene]
684.2　变量 --hv-accent　color-mix(in srgb,var(--hub-card-accent,#9bcfff) 82%,#fff)
685.2　变量 --hv-muted　color-mix(in srgb,var(--ui-text,#edf5ff) 77%,transparent)
686.2　变量 --hv-line　#c5deff24
686.22　变量 --hv-icon　34px
686.37　变量 --hv-flow　48px
690.1　样式 .hv-stage[data-compact]
690.25　变量 --hv-icon　24px
690.40　变量 --hv-flow　36px
691.1　样式 .hv-stage[data-scene] [hidden]
692.1　样式 .hv-mark
694.1　样式 .hv-stage [data-tone=good]
694.28　变量 --hv-tone　#8ce3ca
695.1　样式 .hv-stage [data-tone=watch]
695.29　变量 --hv-tone　#ffcf8b
696.1　样式 .hv-stage [data-tone=bad]
696.27　变量 --hv-tone　#ffa99c
697.1　样式 .hv-heading,.hv-ledger
698.1　样式 .hv-heading>span:last-child,.hv-ledger>span:last-child
699.1　样式 .hv-heading>span:empty
700.1　样式 .hv-kpi-row,.hv-groups,.hv-dock
701.1　样式 .hv-kpi,.hv-group,.hv-app
702.1　样式 .hv-kpi+.hv-kpi,.hv-group+.hv-group
703.1　样式 .hv-kpi strong
704.1　样式 .hv-stage[data-compact] .hv-kpi strong
705.1　样式 .hv-kpi span,.hv-sample-caption,.hv-demo-state
706.1　样式 .hv-group
707.1　样式 .hv-group strong
708.1　样式 .hv-group:first-child .hv-mark
709.1　样式 .hv-group:last-child .hv-mark
710.1　样式 .hv-group .hv-mark
711.1　样式 .hv-dock
712.1　条件或定义 @container hv-panel (width >= 18em) and (width < 35.6em)
713.2　样式 .hv-dock:has(>:nth-child(6):last-child)
715.1　样式 .hv-app
716.1　样式 .hv-app .hv-mark
717.1　样式 .hv-app[data-current]
718.1　样式 .hv-studio
719.1　样式 .hv-studio>.hv-mark
720.1　样式 .hv-history
721.1　样式 .hv-history .hv-heading,.hv-ledger
722.1　样式 .hv-history-plot
727.1　样式 .hv-stage[data-compact] .hv-history-plot
728.1　样式 .hv-stage[data-compact][data-scene=monitor]
729.1　样式 .hv-history-plot i
730.1　样式 .hv-history-plot i:last-child
731.1　样式 .hv-ledger
732.1　样式 .hv-ledger .hv-mark
733.1　样式 .hv-ledger>span:last-child
734.1　样式 .hv-catalog
735.1　样式 .hv-stage[data-compact] .hv-catalog
736.1　样式 .hv-ring
737.1　样式 .hv-ring strong
738.1　样式 .hv-ring::before
740.1　样式 .hv-bar-list,.hv-contact-list,.hv-scroll
741.1　样式 .hv-bar-row
742.1　样式 .hv-bar-row>:last-child
743.1　样式 .hv-bar-label
744.1　样式 .hv-bar-track,.hv-bar-track i
745.1　样式 .hv-bar-track i
746.1　条件或定义 @container hv-panel (width < 25em)
747.2　样式 .hv-stage[data-scene=overview] .hv-kpi-row
748.2　样式 .hv-stage[data-scene=overview] .hv-kpi-row .hv-kpi:last-child strong
750.1　条件或定义 @container hv-panel (width < 245px)
751.2　样式 .hv-kpi strong,.hv-stage[data-compact] .hv-kpi strong
752.2　样式 .hv-ring
753.2　样式 .hv-bar-row
754.2　样式 .hv-bar-track
755.2　样式 .hv-catalog,.hv-stage[data-compact] .hv-catalog
757.1　样式 .hv-demo-box
758.1　样式 .hv-demo-box > *
759.1　样式 .hv-demo-state:empty,.hv-sample-caption:empty
762.1　样式 .hv-ui-live :is(.hv-domain,.hv-window-plane)
767.1　样式 .hv-ui-live[data-component] .hv-demo-state
768.1　样式 .hv-ui-live:is([data-component="box.spatial-domain"],[data-component="box.os-window"]) .hv-demo-box
769.1　样式 .hv-ui-live .hv-domain
769.53　变量 --sky　#9abaff
770.1　样式 .hv-domain .hv-place
773.1　样式 .hv-domain button.hv-place
774.1　样式 .hv-domain button.hv-place:is(:hover,[aria-expanded=true])
775.1　样式 .hv-domain button.hv-place:active
776.1　样式 .hv-domain .hv-domain-sheet
778.1　样式 .hv-domain-sheet svg
779.1　样式 .hv-domain-sheet circle
780.1　样式 .hv-domain-sheet path
781.1　样式 .hv-domain-sheet path:last-child
782.1　样式 .hv-domain:is([data-phase=expanding],[data-phase=expanded]) span.hv-place
783.1　条件或定义 @media (prefers-reduced-motion:no-preference)
784.2　样式 body:not(.reduce-motion) .hv-domain .hv-place
785.2　样式 body:not(.reduce-motion) .hv-domain:is([data-phase=expanding],[data-phase=expanded]) .hv-place
787.1　样式 .hv-ui-live .hv-window-plane
787.91　变量 --task-tint　#9bbcff
788.1　样式 .hv-window-plane>button[hidden]
789.1　样式 .hv-window-plane .hv-window-body
790.1　样式 .hv-window-plane .hv-window-body svg
791.1　样式 .hv-window-body svg path
792.1　样式 .hv-window-body svg rect
793.1　样式 .hv-window-body svg circle
794.1　样式 .hv-window-icon,.hv-window-icon svg
796.1　样式 .hv-actions,.hv-severity,.hv-topbar-right,.hv-demo-topbar
797.1　样式 .hv-severity button
798.1　样式 .hv-severity button[aria-pressed=true]
799.1　样式 .hv-track
```

## map.css

`中枢/AIDEBUG/map.css`

产品与共享层 · 原登记消费 token.glass、ctrl.composer、id.chat-column、box.topbar-glass · 直接引用 hub-window.html、index.html

```text
800.1　样式 .hv-track i
801.1　样式 .hv-demo-box .hv-track
802.1　样式 .hv-sidebar-stage
803.1　样式 .hv-sidebar-work
804.1　样式 .hv-sidebar-stage>.agent-sidebar[hidden],.hv-sidebar-stage>button[hidden]
805.1　样式 .hv-sidebar-stage>button
806.1　样式 .hv-sidebar-stage:has(.agent-sidebar[hidden]) .hv-sidebar-work
807.1　样式 .hv-demo-box .hv-agent
808.1　样式 .hv-agent .agent-conversation-head strong
809.1　样式 .hv-agent .agent-conversation-body>div:first-child
810.1　样式 .hv-demo-box .hv-agent [hidden],.hv-demo-box .hv-agent[hidden],.hv-agent+button[hidden]
811.1　样式 .hv-pipe
812.1　样式 .hv-pipe-step
813.1　样式 .hv-pipe-step strong
814.1　样式 .hv-pipe-step .hv-mark
816.1　样式 .hv-pipe-step:nth-child(2) .hv-mark
817.1　样式 .hv-pipe-step:last-child .hv-mark
818.1　样式 .hv-pipe-step+.hv-pipe-step::before,.hv-pipe-step+.hv-pipe-step::after
822.1　样式 .hv-pipe-step+.hv-pipe-step::after
824.1　样式 .hv-links strong
825.1　样式 .hv-links span
826.1　样式 .hv-contact small
827.1　样式 .hv-topbar-right
828.1　样式 .hv-density,.hv-scroll,.hv-glide-menu
829.1　样式 .hv-density
830.1　样式 .hv-identity-line,.hv-contact
831.1　样式 .hv-initial
832.1　样式 .hv-range-row
833.1　样式 .hv-range-row input[type=range]
834.1　样式 .hv-range-row output
835.1　样式 .hv-range-row .range-number
836.1　样式 .hv-crop-sample
837.1　样式 .hv-canvas
838.1　样式 .hv-canvas path
839.1　样式 .hv-canvas rect
840.1　样式 .hv-canvas rect:first-of-type
841.1　样式 .hv-material
842.1　样式 .hv-glide-menu
843.1　样式 .hv-glide-menu>.glide
844.1　样式 .hv-glide-menu>.glide[data-show=true]
845.1　样式 .hv-glide-menu>.glide[data-jump]
846.1　样式 .hv-glide-menu>button
847.1　样式 .hv-scroll
848.1　样式 .hv-scroll>li,.hv-contact
849.1　样式 .hv-toast
850.1　样式 .hv-menu:popover-open
851.1　样式 .hv-demo-box .program-empty-identity
852.1　样式 .hv-demo-box .ui-pages
854.1　样式 body.reduce-motion :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-search,.city-area,.hub-metric-hint)
855.1　条件或定义 @media(prefers-reduced-motion:reduce)
855.39　样式 :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-search,.city-area,.hub-metric-hint)
857.1　样式 .hub-monitor
858.1　样式 .hub-monitor small,.hub-monitor dt
859.1　样式 .hub-monitor
860.1　样式 .hub-monitor .hub-scores
862.1　样式 .hub-map
863.2　变量 --hub-line　color-mix(in srgb,currentColor 15%,transparent)
864.2　变量 --hub-fill　color-mix(in srgb,currentColor 5%,transparent)
865.2　变量 --hub-muted　color-mix(in srgb,currentColor 74%,transparent)
866.2　变量 --hub-accent　var(--ui-accent,light-dark(#245d85,#aed5f0))
867.2　变量 --hub-warn　var(--ui-warn,light-dark(#953b27,#ffb69c))
868.2　变量 --hub-ok　var(--ui-ok,light-dark(#226047,#a5e2c9))
869.2　变量 --hub-panel　var(--glass-surface,light-dark(#f2f7ffbc,#1726379e))
870.2　变量 --hub-pad　clamp(16px,3vw,32px)
873.1　样式 .hub-desktop.hub-map
874.1　样式 .hub-map,.hub-map *
875.1　样式 .hub-map [hidden]
876.1　样式 .hub-monitor :is(h1,h2,h3,p),.hub-workbench :where(p,h1,h2,h3)
877.1　样式 .hub-monitor h1
878.1　样式 .hub-monitor h2
879.1　样式 .hub-monitor h3
880.1　样式 .hub-head
884.1　样式 .hub-standalone .hub-head
885.1　样式 .hub-head input
889.1　样式 .hub-head input::placeholder
890.1　样式 .hub-head .ui-icon-button svg
891.1　样式 .hub-map #hub-build
892.1　样式 .hub-empty-state
896.1　样式 .hub-scores
897.1　样式 .hub-scores div
898.1　样式 .hub-scores dt,.hub-index h3
899.1　样式 .hub-scores dd
900.1　样式 .hub-scores strong
901.1　样式 .hub-risk
902.1　样式 .hub-risk ul
903.1　样式 .hub-work
904.1　样式 .hub-index
905.1　样式 .hub-index h3
906.1　样式 .hub-monitor button
910.1　样式 .hub-monitor button:hover:not(:disabled),.hub-index button[aria-current=true]
913.1　样式 .hub-map button:disabled
914.1　样式 .hub-map :is(button,input,textarea,a,summary,[role=img]):focus-visible
915.1　样式 .hub-map .hub-stage:focus-visible
916.1　样式 .hub-map .hub-index button
917.1　样式 .hub-map .hub-index button[aria-current=true]
918.1　样式 .hub-detail
919.1　样式 .hub-desktop .hub-detail
920.1　样式 .hub-detail h2
921.1　样式 .hub-detail section
922.1　样式 .hub-map .hub-quiet,.hub-map small
923.1　样式 .hub-state:is([data-state=pass],[data-state=observed])
924.1　样式 .hub-state:is([data-state=fail],[data-state=broken])
925.1　样式 .hub-edge
926.1　样式 .hub-edge :is(p,button)
927.1　样式 .hub-edge p
928.1　样式 .hub-map .hub-edge .hub-here
929.1　样式 .hub-row
930.1　样式 .hub-row:first-of-type
931.1　样式 .hub-map .hub-link,.hub-map button.hub-link
932.1　样式 .hub-map button.hub-link:hover:not(:disabled)
933.1　样式 .hub-map .hub-node-ratings
934.1　样式 .hub-stamp
935.1　样式 .hub-map code
936.1　样式 .hub-map summary
937.1　样式 .hub-map ul
938.1　样式 .hub-map li
939.1　样式 .hub-command[open]
940.1　样式 .hub-command code
941.1　样式 .hub-map .hub-dialog
946.1　样式 .hub-dialog[open]
947.1　样式 .hub-dialog::backdrop
948.1　样式 .hub-dialog header
949.1　样式 .hub-dialog header>div
950.1　样式 .hub-dialog form
951.1　样式 .hub-file
952.1　样式 .hub-file pre
953.1　样式 .hub-file img
954.1　样式 .hub-line
955.1　样式 .hub-line[data-here=true]
956.1　样式 .hub-line small
958.1　样式 .hv-composer-sample
959.1　样式 .hv-demo-composer
960.1　样式 .hv-demo-composer::after
961.1　样式 .hv-demo-composer:focus-within::after
962.1　样式 .hv-demo-composer .sub-input-caret
963.1　样式 .hv-demo-composer:not(:focus-within):has(.hv-demo-input:placeholder-shown) .sub-input-caret
964.1　样式 .hv-demo-input
965.1　样式 .hv-demo-input::placeholder
966.1　样式 .hv-demo-send
967.1　样式 .hv-demo-composer.has-text .hv-demo-send
968.1　样式 .hv-paste-sample
969.1　样式 .hv-paste-card
970.1　样式 .hv-paste-card details
971.1　样式 .hv-paste-card summary
972.1　样式 .hv-paste-card summary::-webkit-details-marker
973.1　样式 .hv-paste-card .paste-icon
974.1　样式 .hv-paste-card .paste-icon::before
975.1　样式 .hv-paste-card .paste-name
976.1　样式 .hv-paste-card .paste-meta
977.1　样式 .hv-paste-card .paste-meta::before
978.1　样式 .hv-paste-card .paste-first
979.1　样式 .hv-paste-card .paste-chevron
980.1　样式 .hv-paste-card details[open] .paste-chevron
981.1　样式 .hv-paste-card .paste-body
982.1　样式 .hv-paste-pre
983.1　样式 .hv-paste-card .paste-remove
984.1　样式 .hv-paste-card .paste-remove::before,.hv-paste-card .paste-remove::after
985.1　样式 .hv-paste-card .paste-remove::after
986.1　样式 .hv-paste-token-line
987.1　样式 .hv-paste-token-chip
988.1　样式 .hv-paste-token-hint
989.1　样式 .hv-chat-sample
990.1　样式 .hv-chat-sample .chat-entry
991.1　样式 .hv-chat-sample .role-ring
992.1　样式 .hv-chat-sample .chat-avatar
993.1　样式 .hv-chat-sample .chat-name
994.1　样式 .hv-chat-sample .chat-text
995.1　样式 .hv-topbar-sample
996.1　样式 .hv-topbar-strip
997.1　样式 .hv-topbar-view
998.1　样式 .hv-ask-sample
999.1　样式 .hv-ask-q
1000.1　样式 .hv-stream-sample
1001.1　样式 .hv-stream-ring
1002.1　条件或定义 @media(max-width:700px)
1004.2　样式 .hub-head
1005.2　样式 .hub-standalone .hub-head
1006.2　样式 .hub-head input
1007.2　样式 .hub-scores div
1008.2　样式 .hub-work
1009.2　样式 .hub-index
1010.2　样式 .hub-edge
1011.2　样式 .hub-edge p
1015.1　样式 .hub-world[data-tracing] .hub-neuron[data-trace=off]
1016.1　样式 .hub-world[data-tracing] .hub-neuron[data-trace=on]
1017.1　样式 .hub-world[data-tracing] .hub-synapse[data-trace=on]
1018.1　样式 .hub-world[data-tracing] .hub-node-label
1021.1　样式 .hub-route-labels
1022.1　样式 .hub-route-labels[hidden],.hub-route-labels [hidden],.hub-route-stop b:empty,.hub-route-stop[data-status=""] svg
1023.1　样式 .hub-world[data-route] .hub-neuron[data-trace=on] .hub-node-label
1024.1　样式 .hub-world .hub-route-lead,.hub-world button.hub-route-stop
1027.1　样式 .hub-world .hub-route-lead
1028.1　样式 .hub-world button.hub-route-stop
1029.2　变量 --route　light-dark(#295f8a,#a5d1ff)
1034.1　样式 .hub-map .hub-workbench:focus
1035.1　样式 .hub-world:not([data-route]) button.hub-route-stop span::before
1036.1　样式 .hub-world button.hub-route-stop[data-compact]
1037.1　样式 .hub-world button.hub-route-stop[data-compact=small]
1038.1　样式 .hub-world:not([data-route]) button.hub-route-stop[data-compact] span::before
1039.1　样式 .hub-route-stop[data-compact] svg
1040.1　样式 .hub-route-stop[data-compact=small] svg
1041.1　样式 .hub-world button.hub-route-stop:active
1042.1　样式 .hub-world button.hub-route-stop:focus-visible
1043.1　样式 .hub-route-stop b
1045.1　样式 .hub-route-stop svg
1046.1　样式 .hub-map :is(.hub-route-stop,#hub-orders):is([data-status="等待核对"],[data-status="记录待核验"],[data-status="失败"])
1046.109　变量 --route　light-dark(#8b5415,#ffce86)
1047.1　样式 .hub-map :is(.hub-route-stop,#hub-orders)[data-status="验图异常"]
1047.63　变量 --route　light-dark(#9b382b,#ff998b)
1048.1　样式 .hub-map :is(.hub-route-stop,#hub-orders)[data-status="已移出"]
1048.62　变量 --route　var(--hub-map-muted)
1049.1　样式 .hub-map :is(.hub-route-stop,#hub-orders)[data-status="已完成"]
1049.62　变量 --route　light-dark(#126c51,#80dbba)
1050.1　样式 .hub-map :is(.hub-route-stop,#hub-orders)[data-status="已取消"]
1050.62　变量 --route　var(--hub-map-muted)
1051.1　条件或定义 @container (max-width:470px)
1051.30　样式 .hub-node-metrics:has(#hub-orders:not([hidden])) #hub-lines
1053.1　样式 .hub-name-lead
1054.1　样式 .hub-world[data-route] .hub-neuron[data-trace=on] .hub-name-lead
1056.1　样式 .hub-network .hub-node-label[data-abbreviated]
1057.1　样式 .hub-world:has(.hub-route-labels:not([hidden])) .hub-neuron[data-order] .hub-node-label
1059.1　样式 .hub-stage[data-orbiting]
1063.1　样式 .city-guide
1064.1　样式 .city-area
1068.1　样式 .city-guide .city-area button
1069.1　样式 .city-guide .city-area button:last-child
1070.1　样式 .city-area
1071.1　样式 .city-area button:first-child
1072.1　样式 .city-area button span
1073.1　样式 .city-area svg
1074.1　样式 #city-search:not([hidden])+.city-area
1075.1　样式 .hub-map[data-inspected] .city-guide,.hub-stage:has([data-tracing]) .city-guide, .city-guide [hidden]
1077.1　样式 .city-guide button,.city-relations button
1081.1　样式 .city-guide button:focus-visible,.city-relations :is(button,summary):focus-visible
1082.1　样式 .city-guide :is(button,input),.city-relations button
1083.1　样式 #city-search:has(input:focus) #city-results .city-result[data-primary=true]
1084.1　样式 #city-search button:enabled:hover,.city-relations button:enabled:hover
1085.1　样式 #city-search button:enabled:active,.city-relations button:enabled:active
1086.1　样式 #city-search
1095.1　样式 #city-search input
1099.1　样式 #city-search input::placeholder
1100.1　样式 #city-search input:focus
1101.1　样式 .city-filters
1102.1　样式 #city-search .city-filters button
1103.1　样式 #city-search .city-filters [aria-pressed=true]
1104.1　样式 #city-search [data-mode="UI"],.city-result[data-scope="UI"]
1104.61　变量 --scope-ink　light-dark(#00685d,#5eead4)
1105.1　样式 #city-search [data-mode="功能"],.city-result[data-scope="功能"]
1105.61　变量 --scope-ink　light-dark(#92315f,#f2a5cf)
1106.1　样式 #city-search .city-filters :is([data-mode="UI"],[data-mode="功能"])
1106.67　变量 --hub-accent　var(--scope-ink)
1107.1　样式 #city-results
1108.1　样式 #city-results .city-result
1112.1　样式 .city-result b,.city-result span
1113.1　样式 .city-result span
1114.1　样式 .city-result small
1115.1　样式 #city-search>small,#city-results p
1116.1　样式 #city-results p
1119.1　条件或定义 @container (min-width:720px) and (max-width:1116px)
1120.2　样式 #city-search
1122.1　条件或定义 @container (max-width:719px)
1123.2　样式 .city-guide:has(#city-search:not([hidden]))
1124.2　样式 #city-search
1125.2　样式 .hub-stage:has(#city-search:not([hidden])) .hub-readout
1129.2　条件或定义 @media(max-height:520px)
1130.3　样式 #city-search
1131.3　样式 .hub-stage:has(#city-search:not([hidden])) .hub-readout
1132.3　样式 .city-result span
1135.1　条件或定义 @container(max-width:490px)
1136.2　样式 #city-search
1137.2　样式 #city-search .city-filters
1138.2　样式 #city-search .city-filters button
1139.2　样式 #city-results .city-result
1140.2　样式 .city-result small
1142.1　条件或定义 @container(max-width:260px)
1143.2　样式 #city-search
1144.2　样式 #city-search input
1145.2　样式 #city-search .city-filters
1146.2　样式 #city-search .city-filters button
1147.2　样式 #city-results
1148.2　样式 #city-results .city-result
1150.1　条件或定义 @media(max-height:300px)
1151.2　样式 #city-search
1152.2　样式 #city-search input
1153.2　样式 #city-search .city-filters
1154.2　样式 #city-search .city-filters button
1155.2　样式 #city-search>small
1156.2　样式 #city-results
1157.2　样式 #city-results .city-result
1159.1　条件或定义 @container(max-width:215px)
1160.2　样式 #city-search .city-filters
1161.2　样式 #city-search .city-filters button
1163.1　样式 .hub-map .city-file-path
1164.1　样式 .city-relations
1165.1　样式 .city-relations:empty
1166.1　样式 .city-relation-row
1167.1　样式 .city-rel-name
1168.1　样式 .city-targets
1169.1　样式 .city-targets>*
1170.1　样式 .city-targets>:not(:first-child)::before
```

## map.css

`中枢/AIDEBUG/map.css`

产品与共享层 · 原登记消费 token.glass、ctrl.composer、id.chat-column、box.topbar-glass · 直接引用 hub-window.html、index.html

```text
1171.1　样式 .city-targets .city-symbol,.city-none
1172.1　样式 .hub-doc-view .city-source h3
1173.1　样式 .hub-doc-view .city-source pre
1177.1　样式 .city-source pre>span
1178.1　样式 .city-source pre>span::before
1180.1　样式 .hub-stage[data-code-focus] .hub-neuron:not([data-rel],[data-trace],:focus-visible)
1181.1　样式 .hub-node-port
1182.1　样式 .hub-stage[data-orbiting] .hub-node-port,.hub-node-label[data-abbreviated]~.hub-node-port
1183.1　样式 .city-source pre>[data-current]
1185.1　样式 .hub-stage[data-orbiting] .hub-synapse[data-cross=true]:not([data-state=fail],[data-state=broken],[data-state=expired])
1187.1　样式 .hub-brief-fact
1188.1　样式 .hub-brief-fact:before
1189.1　样式 .hub-brief-fact[data-tone=bad]
1190.1　样式 .hub-brief-fact[data-tone=watch]
1191.1　样式 .hub-brief-fact[data-tone=bad]:before
1194.1　样式 .hub-direct-readout
1195.2　变量 --tone　#bacbe3
1200.1　样式 .hub-direct-readout[data-tone=good]
1200.37　变量 --tone　#81ebcf
1201.1　样式 .hub-direct-readout[data-tone=recovered]
1201.42　变量 --tone　#7de4ff
1202.1　样式 .hub-direct-readout[data-tone=watch]
1202.38　变量 --tone　#ffd295
1203.1　样式 .hub-direct-readout[data-tone=stale]
1203.38　变量 --tone　#e2c58f
1204.1　样式 .hub-direct-readout[data-tone=bad]
1204.36　变量 --tone　#ffab98
1205.1　样式 .hub-direct-head
1206.1　样式 .hub-direct-sys
1207.1　样式 .hub-direct-badge
1208.1　样式 .hub-direct-summary
1209.1　样式 .hub-direct-stale
1210.1　样式 .hub-direct-meta
1213.1　条件或定义 @container (max-width:260px)
1214.2　样式 .hub-node-detail.hub-glass-box
1215.2　样式 .hub-node-detail .hub-block-head
1216.2　样式 .hub-node-detail .hub-block-head .hub-block-title
1217.2　样式 .hub-node-detail button.hub-back-fab
1218.2　样式 .hub-direct-readout
1219.2　样式 .hub-direct-summary
1220.2　样式 .hub-direct-meta,.hub-direct-stale
1222.1　条件或定义 @media (max-height:220px)
1223.2　样式 .hub-map[data-inspected] .hub-zoom
1224.2　样式 .hub-node-detail.hub-glass-box
1225.2　样式 .hub-node-detail .hub-block-head
1226.2　样式 .hub-node-detail .hub-block-head .hub-block-title
1227.2　样式 .hub-node-detail button.hub-back-fab
1230.1　样式 .hv-delivery .hv-pipe-step[data-tone=quiet]
1230.45　变量 --hv-tone　var(--hv-muted)
1231.1　样式 .hv-delivery .hv-pipe-step[data-tone] .hv-mark
1232.1　样式 .hv-delivery .hv-pipe-step strong
1233.1　样式 .hv-delivery .hv-pipe-step:is([data-tone=bad],[data-tone=watch],[data-tone=quiet]) strong
1237.1　样式 :is(.hub-scene,.hub-readout-demo) .hv-ui-live[inert]
1238.2　变量 --hv-ink　var(--hub-card-accent,#89e1d3)
1239.2　变量 --hv-stroke　color-mix(in srgb,var(--hv-ink) 57%,transparent)
1240.2　变量 --hv-tick　linear-gradient(var(--hv-stroke),var(--hv-stroke))
1249.1　样式 .hv-ui-live[inert]::before,.hv-ui-live[inert]::after
1252.1　样式 .hv-ui-live[inert]::before
1257.1　样式 .hv-ui-live[inert]::after
1263.1　样式 .hub-scene .hv-ui-live[inert] .hv-demo-box
1264.1　样式 .hub-readout-demo:has(>.hv-ui-live[inert])
1266.1　样式 .hub-readout-demo:has(>.hv-ui-live[inert]), .hub-readout-demo>.hv-ui-live[inert], .hub-readout-demo>.hv-ui-live[inert]>.hv-demo-box
1269.1　样式 .hub-readout-demo .hv-ui-live[inert]
1270.1　样式 .hub-readout-demo .hv-ui-live[inert]::after
1271.1　样式 .hv-ui-live[inert] .hv-field-sample
1272.1　样式 .hv-field-sample .ui-input
1276.1　样式 .hv-field-sample .ui-feedback-message
1277.1　样式 .hv-field-sample .ui-feedback-message::before
1282.1　样式 .hv-ui-live[inert] .hv-toast,.hv-ui-live[inert] .hv-notice-sample
1286.1　样式 .hv-ui-live[inert] .hv-toast::before
1290.1　样式 .hv-notice-sample::before
1291.1　样式 .hv-ui-live[inert] .hv-track
1292.1　样式 .hv-ui-live[inert] .hv-track i
1293.1　样式 #hub-view .hub-scene .hv-ui-live[inert] :is(dialog.hv-dialog,.hv-menu)
1297.1　样式 .hv-ui-live[inert] .hv-dialog h2
1298.1　样式 .hv-ui-live[inert] .hv-dialog .ui-dialog-actions
1300.1　样式 .hv-states
1301.1　样式 .hv-states::before
1302.1　样式 .hv-states>:last-child
1303.1　样式 .hv-tip-sample
1304.1　样式 .hv-ui-live[inert] .hv-topbar-landscape
1308.1　样式 .hv-ui-live[inert] .hv-topbar-landscape .hv-topbar-strip
1311.1　样式 .hv-topbar-landscape i
```

## map.html

`中枢/AIDEBUG/map.html`

产品与共享层 · 原清单未列入

```text
9.1　标记 body.hub-standalone
10.2　标记 main#aidebug-standalone
```

## map.mjs

`中枢/AIDEBUG/map.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.spatial-domain、ctrl.composer、id.chat-column · 直接引用 hub-window.mjs、app.mjs

```text
45.41　创建或交互 doc.createElement　'wbr'
49.13　创建或交互 doc.createElement　'ol'
52.13　创建或交互 doc.createElement　'li'
53.3　动态状态 row.dataset.bankFile　file.id
53.32　动态状态 row.dataset.path　file.path
54.16　创建或交互 doc.createElement　'span'
54.42　动态状态 pathEl.className　'hub-bank-path'
55.16　创建或交互 doc.createElement　'strong'
59.16　创建或交互 doc.createElement　'small'
60.4　创建或交互 small.replaceChildren　...buildWrapPathNodes(doc,prefix)
65.4　动态状态 row.dataset.lines　String(file.lines)
66.18　创建或交互 doc.createElement　'span'
66.44　动态状态 linesEl.className　'hub-bank-lines'
183.15　创建或交互 doc.getElementById　'dock-hub'
183.51　创建或交互 doc.createElement　'section'
184.2　动态状态 page.id　'hub-view'
184.21　动态状态 page.className　'hub-desktop hub-map'
184.58　动态状态 page.hidden　true
185.2　动态状态 page.innerHTML　  <div class="hub-canvas-shell"> <h1 id="hub-title" class="hub-sr-only" tabindex="-1">中枢</h1> <div class="hub-stage canvas-surf…
186.3　标记 div.hub-canvas-shell
187.4　标记 h1#hub-title.hub-sr-only
189.5　标记 div.hub-stage.canvas-surface　Aieyra 中枢工程地图
190.6　标记 canvas.hub-volume
191.6　标记 div.hub-world
192.7　标记 svg.hub-network　group · 工程地图与依赖关系
194.6　标记 p.hub-empty-state　status
195.6　标记 div.hub-zoom　group · 画布缩放与复位
197.5　标记 section#hub-node-card.hub-workbench
198.6　标记 article.hub-glass-box.hub-node-detail
199.7　标记 header.hub-block-head
200.8　标记 button#hub-back-fab.hub-back-fab　返回地图 · 返回地图（Esc） · button
201.7　标记 svg
201.174　标记 path
203.8　标记 h2#hub-node-name.hub-block-title.hub-card-name
204.8　标记 div.hub-node-metrics
205.9　标记 span#hub-health.hub-stat.hub-health　img
205.70　标记 i
205.77　标记 b
206.9　标记 span#hub-score-ring.hub-stat　img
207.10　标记 svg
207.54　标记 circle
207.86　标记 circle#hub-score-arc.hub-ring-fg
208.10　标记 b.hub-card-score
210.9　标记 span#hub-io.hub-stat　img
211.10　标记 svg
211.54　标记 path
211.106　标记 path#hub-io-in
211.157　标记 path#hub-io-out
212.10　标记 b.hub-card-io
214.9　标记 span#hub-proof.hub-stat　img
215.10　标记 svg
215.54　标记 path
215.116　标记 b
217.9　标记 span#hub-team.hub-stat　img
218.10　标记 svg
218.54　标记 circle
218.86　标记 path
218.155　标记 b
220.9　标记 span#hub-orders.hub-stat　img
221.10　标记 svg
221.54　标记 path
221.67　标记 b
223.9　标记 span#hub-catalog.hub-stat　img
224.10　标记 svg
224.54　标记 path
224.116　标记 path
224.200　标记 b
226.9　标记 span#hub-lines.hub-stat　img
227.10　标记 svg
227.54　标记 path
227.112　标记 b
229.9　标记 span#hub-performance.hub-stat　img
230.10　标记 svg
230.54　标记 path
230.99　标记 polyline
230.116　标记 b
234.7　标记 div.hub-node-content
235.8　标记 div#hub-wire-status　status
235.55　标记 strong
235.76　标记 span
235.89　标记 meter　本轮缓存比例
236.8　标记 div#hub-doc-view.hub-doc-view　region
242.2　创建或交互 doc.getElementById　'view-content'
243.16　创建或交互 page.querySelector　s
267.18　标记 circle
267.49　标记 path
268.20　标记 path
268.65　标记 path
269.20　标记 rect
269.69　标记 rect
269.117　标记 rect
269.164　标记 path
270.18　标记 rect
270.75　标记 rect
270.129　标记 rect
270.183　标记 rect
271.19　标记 polygon
271.75　标记 circle
272.20　标记 rect
272.76　标记 path
273.19　标记 path
274.23　标记 circle
274.54　标记 path
275.21　标记 path
393.33　标记 path
394.32　标记 path
395.42　标记 path
396.66　标记 circle
396.91　标记 path
397.29　标记 path
397.73　标记 path
399.35　标记 path
399.74　标记 path
400.37　标记 rect
400.94　标记 circle
401.29　标记 circle
420.40　创建或交互 doc.body.classList.contains　'reduce-motion'
453.55　动态状态 b.id　'hub-zoom-'+id
517.3　动态状态 volume.hidden　!enabled
518.3　动态状态 stageEl.dataset.renderer　enabled?'canvas2d':'recovery'
524.3　创建或交互 stageEl.toggleAttribute　'data-code-focus'
564.47　创建或交互 card.querySelector　'.hub-glass-box'
565.34　动态状态 card.dataset.phase　phase
573.20　创建或交互 svg.querySelector　'.hub-nodes'
579.4　创建或交互 nodesLayer.setAttribute　'transform'
580.4　创建或交互 circuits.layer.setAttribute　'transform'
589.4　创建或交互 core.setAttribute　'transform'
592.48　创建或交互 reg.el.toggleAttribute　'data-current'
600.47　创建或交互 g.setAttribute　'transform'
602.15　创建或交互 g.toggleAttribute　'data-distant'
607.4　创建或交互 edge.el.setAttribute　'd'
618.2　创建或交互 stageEl.addEventListener　'focusin'
621.2　创建或交互 stageEl.addEventListener　'focusout'
675.43　动态状态 el.style.display　mode?'':'none'
694.8　创建或交互 doc.createElementNS　'g'
695.15　创建或交互 doc.createElementNS　'rect'
695.65　创建或交互 doc.createElementNS　'text'
696.6　创建或交互 bg.setAttribute　'rx'
696.32　创建或交互 text.setAttribute　'text-anchor'
697.17　创建或交互 doc.createElementNS　'line'
698.6　创建或交互 lead.setAttribute　'stroke'
698.55　创建或交互 lead.setAttribute　'opacity'
706.5　创建或交互 lead.setAttribute　'x1'
706.38　创建或交互 lead.setAttribute　'y1'
707.5　创建或交互 lead.setAttribute　'x2'
707.48　创建或交互 lead.setAttribute　'y2'
708.5　动态状态 lead.style.display　expanded||dist*(1-start)-offset>5?'':'none'
710.48　创建或交互 g.setAttribute　'transform'
713.32　创建或交互 g.toggleAttribute　'data-file'
714.5　创建或交互 rect.setAttribute　'x'
714.34　创建或交互 rect.setAttribute　'y'
715.5　创建或交互 rect.setAttribute　'width'
715.34　创建或交互 rect.setAttribute　'height'
716.5　创建或交互 text.setAttribute　'y'
716.38　创建或交互 text.setAttribute　'font-size'
773.14　创建或交互 traceTags.replaceChildren
800.13　创建或交互 doc.createElementNS　tag
801.45　创建或交互 el.setAttribute　k
804.3　创建或交互 traceTags.setAttribute　'transform'
810.4　界面构造 create　create('line',{x1:x,y1:y,x2:a,y2:b,stroke:color,'stroke-width':1})
811.4　界面构造 create　create('circle',{cx:x,cy:y,r:2.5,fill:color})
812.4　界面构造 create　create('rect',{x:left,y:top,width:w,height:h,rx:8,fill:'#08182cee',stroke:color,'stroke-opacity':.45})
813.4　界面构造 create　create('text',{x:left+w/2,y:top+17,'text-anchor':'middle',fill:color,'font-size':12,'font-weight':550})
893.3　动态状态 card.dataset.direction　direction
894.3　创建或交互 card.style.setProperty　'--hub-arrive'
904.26　创建或交互 card.style.setProperty　'--hub-panel-width'
905.27　创建或交互 card.style.setProperty　'--hub-panel-height'
906.22　动态状态 card.style.left　x+'px'
907.22　动态状态 card.style.top　y+'px'
950.3　创建或交互 el.setAttribute　'aria-label'
958.3　动态状态 scoreRing.hidden　!!guide&&!registered
959.3　动态状态 ioEl.hidden　!!guide&&!links
960.3　动态状态 catalogEl.hidden　!component&&!node.bank
971.3　创建或交互 catalogEl.querySelector　'b'
972.3　动态状态 catalogEl.dataset.type　node.bank?'files':'links'
976.3　动态状态 linesEl.hidden　!text
981.3　创建或交互 linesEl.querySelector　'b'
985.3　创建或交互 teamEl.toggleAttribute　'data-growth'
987.4　动态状态 teamEl.hidden　!team
989.4　创建或交互 teamEl.querySelector　'b'
994.3　动态状态 teamEl.hidden　!id.startsWith('link.')||!rows?.length
1000.3　创建或交互 teamEl.querySelector　'b'
1008.3　动态状态 performanceEl.hidden　!samples.length
1011.3　创建或交互 performanceEl.querySelector　'b'
1013.15　创建或交互 performanceEl.querySelector　'polyline'
1014.3　创建或交互 graph.setAttribute　'points'
1016.3　创建或交互 performanceEl.toggleAttribute　'data-single'
1022.3　创建或交互 target.replaceChildren　...buildWrapPathNodes(doc,path)
1027.34　创建或交互 doc.createElement　'span'
1028.18　创建或交互 target.querySelectorAll　'a,button'
1028.68　创建或交互 doc.createTextNode　a.textContent
1029.22　创建或交互 target.querySelectorAll　'details'
1030.22　创建或交互 target.querySelectorAll　'.markdown-table'
1031.21　创建或交互 table.querySelectorAll　'thead th'
1033.5　创建或交互 table.classList.add　'hub-readable-table'
1034.25　创建或交互 table.classList.add　'hub-wide-table'
1035.22　创建或交互 table.querySelectorAll　'tbody tr'
1037.7　动态状态 cell.dataset.field　labels[i]||''
1038.19　创建或交互 doc.createElement　'span'
1040.25　创建或交互 value.querySelectorAll　'code'
1051.21　创建或交互 target.querySelectorAll　'p,li,h1,h2,h3,h4,th,td>span'
1058.17　创建或交互 doc.createElement　'span'
1058.43　动态状态 unit.className　'hub-quantity'
1066.15　界面构造 add　add(box,'div','','hub-inline-facts')
1071.43　创建或交互 teamEl.querySelector　'b'
1072.4　动态状态 facts.hidden　!items.length
1075.4　动态状态 facts.dataset.facts　sig
1075.28　创建或交互 facts.replaceChildren
1077.16　界面构造 add　add(facts,'div')
1077.41　动态状态 part.dataset.tone　tone
1078.5　界面构造 add　add(part,'small',label)
1078.29　界面构造 add　add(part,'strong',String(value))
1130.3　动态状态 direct.dataset.sig　sig
1131.3　动态状态 direct.dataset.scope　info.scope||'node'
1132.3　动态状态 direct.dataset.system　info.systemId
1133.3　动态状态 direct.dataset.status　info.status
1134.3　动态状态 direct.dataset.tone　info.tone
1135.3　创建或交互 direct.replaceChildren
1136.14　界面构造 add　add(direct,'div','','hub-direct-head')
1141.3　界面构造 add　add(head,'span',scopeTag,'hub-direct-sys')
1142.3　界面构造 add　add(head,'strong',info.shape+' '+info.statusLabel,'hub-direct-badge')
1143.3　界面构造 add　add(direct,'p',info.summary,'hub-direct-summary')
1144.23　界面构造 add　add(direct,'small',info.staleDetail,'hub-direct-stale')
1145.3　界面构造 add　add(direct,'small','来源：'+info.source+' · 时效：'+info.freshness,'hub-direct-meta')
1146.22　界面构造 add　add(direct,'small',info.dailyLabel,'hub-direct-meta')
1155.3　创建或交互 box.classList.add　'hub-bank-overview'
1156.3　动态状态 box.dataset.ownerId　owner?.id||''
1157.3　动态状态 box.dataset.ownerZone　block.hubZone||''
1158.15　界面构造 add　add(box,'div','','hub-scene hub-page-cover')
1160.3　界面构造 add　add(cover,'strong',label?'所属中心 · '+label:'源码区')
1161.3　界面构造 add　add(cover,'span',[formatZh(sites.length)+' 个文件',lines!==null&&formatZh(lines)+' 行', symbols!==null&&formatZh(symbols)+' 处声明'].f…
1164.16　界面构造 add　add(box,'section','','hub-direct-readout')
1165.3　创建或交互 direct.setAttribute　'aria-label'
1173.18　界面构造 add　add(box,'section','','hub-linked')
1174.4　界面构造 add　add(related,'h3','直连区域')
1175.15　界面构造 add　add(related,'div','','hub-brief-links')
1179.16　界面构造 add　add(list,'span','','hub-peer')
1180.28　界面构造 add　add(item,'span',peer.label)
1184.15　界面构造 add　add(box,'section','','hub-bank-files')
1185.3　界面构造 add　add(files,'h3','源码文件')
1186.21　界面构造 add　add(files,'p','当前索引中没有源码文件')
1196.13　创建或交互 doc.createElement　'section'
1197.3　动态状态 box.className　'hub-brief'
1199.15　创建或交互 doc.createElement　tag
1201.11　动态状态 item.className　cls
1205.15　创建或交互 doc.createElementNS　'svg'
1206.4　创建或交互 icon.setAttribute　'viewBox'
1206.47　创建或交互 icon.setAttribute　'aria-hidden'
1207.4　动态状态 icon.innerHTML　glyphForNode(n,zoneOf(n))
1214.15　界面构造 add　add(box,'div','','hub-scene')
1216.4　创建或交互 scene.classList.add　'hub-page-cover'
1218.4　界面构造 add　add(scene,'strong',f?f.blockLabel:node.material||'知识库')
1219.9　界面构造 add　add(scene,'span',[Number.isFinite(f.lines)&&formatZh(f.lines)+' 行',Number.isFinite(f.symbols)&&f.symbols+' 处声明'].filter(Boolean…
1228.14　界面构造 add　add(box,'div','','hub-brief-fact')
1229.16　界面构造 add　add(box,'section','','hub-direct-readout')
1230.3　创建或交互 direct.setAttribute　'aria-label'
1245.4　动态状态 fact.hidden　!text
1246.4　动态状态 fact.dataset.tone　issue?'bad':signal?.tone||'good'
1258.18　界面构造 add　add(box,'section','','hub-linked')
1259.4　界面构造 add　add(related,'h3',node.region?'模块':'关联')
1260.15　界面构造 add　add(related,'div','','hub-brief-links')
1262.15　界面构造 add　add(list,'span','','hub-peer')
1265.5　界面构造 add　add(row,'span',name)
1266.5　动态状态 row.dataset.state　n.state||''
1286.3　动态状态 linesEl.hidden　true
1287.3　创建或交互 headingEl.setAttribute　'aria-label'
1288.3　创建或交互 docViewEl.replaceChildren
1292.4　动态状态 card.dataset.kind　'bank'
1292.29　动态状态 card.dataset.bankId　node.bank.block.id
1297.4　动态状态 card.dataset.kind　node.kind
1300.4　动态状态 card.dataset.kind　node.kind
1303.3　动态状态 card.dataset.kind　node.isCode?'source':node.component?'component':node.kind==='kb-doc'?'document':node.id===heartId?'sense':'node'
1305.4　动态状态 card.dataset.kind　'growth'
1309.15　创建或交互 doc.createElement　'div'
1310.4　动态状态 pane.id　'hub-module-details'
1310.33　动态状态 pane.className　'hub-module-details'
1319.18　创建或交互 doc.createElement　'section'
1319.53　创建或交互 doc.createElement　'h3'
1320.4　动态状态 preview.className　'city-source'
1329.15　创建或交互 doc.createElement　'pre'
1331.16　创建或交互 doc.createElement　'span'
1332.6　动态状态 row.dataset.line　String(start+i)
1333.6　创建或交互 row.toggleAttribute　'data-current'
1344.14　创建或交互 doc.createElement　'article'
1345.3　动态状态 body.className　'hub-reading markdown'
1345.58　动态状态 body.dataset.material　node.material
1366.5　创建或交互 body.replaceChildren
1368.5　动态状态 body.dataset.loaded　'true'
1381.2　动态状态 backFabBtn.onclick　unpin
1433.3　动态状态 el.dataset.active　'true'
1483.20　动态状态 stageEl.dataset.moving　'true'
1504.11　动态状态 stageEl.dataset.detail　String(step)
1512.59　动态状态 worldEl.style.transform　transform
1515.4　创建或交互 circuits.layer.style.setProperty　'--hub-wire-unit'
1516.4　创建或交互 circuits.layer.style.setProperty　'--hub-arrow-scale'
1521.46　动态状态 svg.dataset.zoom　zStr
1522.44　动态状态 svg.dataset.pan　pStr
1542.19　动态状态 stageEl.dataset.station　view.station
1641.2　创建或交互 stageEl.addEventListener　'wheel'
1668.12　动态状态 stageEl.dataset.dragging　'true'
```

## map.mjs

`中枢/AIDEBUG/map.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.spatial-domain、ctrl.composer、id.chat-column · 直接引用 hub-window.mjs、app.mjs

```text
1674.2　创建或交互 win.addEventListener　'blur'
1764.15　创建或交互 nodeEls.get(info.district?.root?.id||info.id)?.querySelector　'.hub-node-glyph'
1770.19　创建或交互 marker?.querySelector　'.hg-caption'
1819.21　动态状态 stageEl.dataset.glance　info.id
1855.2　创建或交互 stageEl.addEventListener　'pointerdown'
1856.2　创建或交互 stageEl.addEventListener　'click'
1886.3　创建或交互 stageEl.toggleAttribute　'data-inspecting'
1899.3　动态状态 svg.dataset.focus　'true'
1900.3　动态状态 worldEl.dataset.focusEdges　'true'
1905.4　动态状态 item.el.dataset.rel　item.membership?'member':outgoing?'out':'in'
1909.11　动态状态 pg.dataset.rel　'peer'
1913.4　动态状态 selfG.dataset.rel　'self'
1914.25　动态状态 selfG.dataset.pinned　'true'
1925.42　动态状态 card.hidden　true
1935.3　创建或交互 inspectionSource(pinnedNodeId)?.setAttribute　'aria-expanded'
1943.3　动态状态 card.inert　true
1958.4　创建或交互 card.addEventListener　'transitionend'
1970.3　创建或交互 docViewEl.querySelector('.hub-scene:not(.hub-page-cover)')?.replaceChildren
1970.3　创建或交互 docViewEl.querySelector　'.hub-scene:not(.hub-page-cover)'
1978.3　动态状态 wireBar.hidden　!signal
1980.3　动态状态 wireBar.dataset.state　signal.state
1982.3　创建或交互 wireBar.querySelector　'span'
1983.15　创建或交互 wireBar.querySelector　'meter'
1984.3　动态状态 meter.hidden　signal.cachePercent===null
1992.39　创建或交互 nodeEls.get(id)?.setAttribute　'data-protocol'
2012.3　动态状态 card.dataset.state　check.state
2017.3　动态状态 healthEl.hidden　!['broken','fail','blocked'].includes(check.state)
2018.3　创建或交互 healthEl.querySelector　'b'
2024.3　动态状态 proofEl.hidden　!evidence||!registered
2026.4　创建或交互 proofEl.querySelector　'b'
2031.3　创建或交互 scoreRing.toggleAttribute　'data-empty'
2032.3　动态状态 scoreArcEl.style.strokeDashoffset　String(100-(scoreVal??0))
2033.3　创建或交互 card.querySelector　'.hub-card-score'
2035.3　创建或交互 card.querySelector　'.hub-card-io'
2037.3　动态状态 ioInEl.style.strokeDashoffset　String(100-100*inN/ioSum)
2038.3　动态状态 ioOutEl.style.strokeDashoffset　String(100-100*outN/ioSum)
2054.4　创建或交互 inspectionSource(pinnedNodeId)?.setAttribute　'aria-expanded'
2058.14　创建或交互 source.setAttribute　'aria-expanded'
2058.58　创建或交互 source.setAttribute　'aria-controls'
2069.3　动态状态 card.dataset.domain　zm.domain||'runtime'
2070.3　创建或交互 card.style.setProperty　'--hub-card-accent'
2071.3　创建或交互 card.querySelector　'.hub-card-name'
2078.17　创建或交互 docViewEl.querySelector　'.hub-scene:not(.hub-page-cover)'
2115.36　动态状态 view.inert　true
2115.52　动态状态 view.dataset.compact　'true'
2116.5　创建或交互 target.replaceChildren　view
2129.3　动态状态 card.inert　false
2129.20　动态状态 card.hidden　false
2136.3　动态状态 page.dataset.inspected　'true'
2147.22　创建或交互 doc.createElement　'canvas'
2177.3　动态状态 stageEl.dataset.layout　plane.vertical?'portrait':'landscape'
2223.12　创建或交互 doc.createElementNS　tag
2224.45　创建或交互 n.setAttribute　k
2272.18　界面构造 make　make('g',{class:'hub-viewport'})
2273.21　界面构造 make　make('g',{class:'hub-regions'})
2274.27　界面构造 make　make('g',{class:'hub-code-districts','aria-hidden':'true'})
2275.19　界面构造 make　make('g',{class:'hub-edges'})
2276.19　界面构造 make　make('g',{class:'hub-nodes'})
2277.13　界面构造 make　make('g',{class:'city-trace-tags','pointer-events':'none','aria-hidden':'true'})
2287.13　界面构造 make　make('g',{class:'hub-code-district-label','data-bank':block.id,style:'--bank-accent:'+(block.color||'#7fe8f2')})
2290.15　界面构造 make　make('g',{class:'hub-bank-core','data-bank-core':block.id,tabindex:0,role:'button', 'aria-label':block.label+'，'+block.count+' …
2295.16　界面构造 make　make('g',{transform:'scale('+(r/8)+')'})
2296.17　界面构造 make　make('rect',{x:-8,y:-8,width:16,height:16,rx:2.6})
2297.5　界面构造 make　make('path',{d:NODE_GLYPHS[sourceGlyph[block.id]]||'M-2 -3L-5 0L-2 3M2 -3L5 0L2 3M1 -4L-1 4'})
2299.4　创建或交互 core.addEventListener　'keydown'
2303.4　创建或交互 core.addEventListener　'focus'
2304.4　创建或交互 core.addEventListener　'blur'
2315.11　界面构造 make　make('g',{class:'hub-region','data-zone':id,'data-domain':meta.domain,'aria-hidden':'true',style: --zone-accent:${meta.accent} …
2375.15　界面构造 make　make('path',{ class:'hub-synapse','data-state':edgeState,'data-from':edge.from,'data-to':edge.to, 'data-cross':String(cross), s…
2380.23　创建或交互 path.setAttribute　'data-membership'
2385.49　创建或交互 path.setAttribute　'data-branch'
2402.44　界面构造 make　make('tspan',{x:'0',dy:i?(title.district?22:18):0},line)
2421.12　界面构造 make　make('g',{ class:'hub-neuron','data-node':n.id,'data-state':st,'data-zone':zId,'data-domain':zm.domain, 'data-form':p.form||'',…
2428.16　创建或交互 g.setAttribute　'data-region'
2429.13　创建或交互 g.setAttribute　'data-heart'
2431.16　动态状态 g.dataset.family　p.family
2432.16　动态状态 g.dataset.parent　p.parent
2433.16　创建或交互 g.setAttribute　'data-branch'
2436.15　界面构造 make　make('rect',{class:'hub-node-ring',x:-ringR,y:-ringR,width:2*ringR,height:2*ringR, rx:ringR*cornerRatio(p),'stroke-width':n.reg…
2438.25　创建或交互 g.style.setProperty　'--hub-detail-corner'
2442.16　界面构造 make　make('g',{class:'hub-node-glyph','pointer-events':'none'})
2445.27　界面构造 make　make('path',{d:single[1]})
2446.9　动态状态 glyph.innerHTML　icon
2447.4　创建或交互 glyph.setAttribute　'transform'
2448.18　界面构造 make　make('text',{class:'hub-node-label',x:'0',y:'0','text-anchor':'middle'})
2453.4　创建或交互 g.setAttribute　'role'
2454.4　创建或交互 g.setAttribute　'tabindex'
2455.4　创建或交互 g.setAttribute　'aria-label'
2456.4　创建或交互 g.setAttribute　'aria-controls'
2457.4　创建或交互 g.setAttribute　'aria-expanded'
2460.13　创建或交互 g.querySelector　'.hub-chip'
2460.61　创建或交互 g.querySelector　'.chip-trace'
2470.4　创建或交互 g.addEventListener　'keydown'
2475.4　创建或交互 g.addEventListener　'click'
2483.5　动态状态 g.dataset.world　[origin.x,origin.y,origin.radius||16].join(',')
2492.3　创建或交互 svg.setAttribute　'role'
2493.3　创建或交互 svg.setAttribute　'aria-label'
2494.3　创建或交互 svg.setAttribute　'width'
2495.3　创建或交互 svg.setAttribute　'height'
2496.3　创建或交互 svg.setAttribute　'viewBox'
2497.3　动态状态 svg.style.width　 ${viewW}px
2498.3　动态状态 svg.style.height　 ${viewH}px
2500.3　创建或交互 svg.replaceChildren　fragment
2616.21　创建或交互 svg.querySelector　'.hub-node-ring'
2617.17　创建或交互 page.setAttribute　'aria-busy'
2671.4　动态状态 emptyState.hidden　!!d.network.nodes.length
2678.4　动态状态 emptyState.hidden　false
2693.3　动态状态 orderMetric.hidden　!state||!['workspace.receipt','core.image-service','workspace.artist'].includes(id)
2696.3　动态状态 orderMetric.dataset.status　badge
2697.3　创建或交互 orderMetric.querySelector('path').setAttribute　'd'
2697.3　创建或交互 orderMetric.querySelector　'path'
2698.3　创建或交互 orderMetric.querySelector　'b'
2708.5　动态状态 g.dataset.order　state
2710.5　创建或交互 g.setAttribute　'aria-description'
2732.2　创建或交互 doc.addEventListener　'aieyra:canvas-saved'
2733.2　创建或交互 win.addEventListener　'pagehide'
2819.13　动态状态 button.onclick　()=>{ if(navigation.is(page.id)){close();return;} navigation.open(page.id,'中枢',{viewKey:'hub'});stageEl.focus({preventScroll:tr…
2823.2　创建或交互 page.addEventListener　'keydown'
2902.2　创建或交互 doc.addEventListener　'hub-overlay-bounds'
2903.2　创建或交互 doc.addEventListener　'hub:board-hint'
2905.2　创建或交互 doc.addEventListener　'workspace-view-change'
2908.4　创建或交互 button.setAttribute　'aria-current'
2909.42　创建或交互 button.setAttribute　'aria-current'
2911.2　创建或交互 doc.addEventListener　'visibilitychange'
2912.2　创建或交互 win.addEventListener　'pagehide'
```

## material-shelf.mjs

`中枢/AIDEBUG/material-shelf.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
64.16　界面构造 add　add(parent,'section','','hub-material-report')
65.2　动态状态 section.dataset.shelf　fn?'function':'ui'
67.16　界面构造 add　add(section,'h3',text)
68.18　界面构造 add　add(header,'small',String(total))
71.14　界面构造 add　add(row,'div','','hub-shelf-row')
72.3　界面构造 add　add(item,'strong',label)
73.11　界面构造 add　add(item,'span',hint)
76.74　界面构造 add　add(section,'p',items.map(x=>x.name).join(' / '),'hub-shelf-names')
81.2　界面构造 add　add(section,'p',summary,'hub-shelf-total')
87.14　界面构造 add　add(section,'div','','hub-shelf-motion')
101.14　界面构造 add　add(section,'div','',fn?'hub-shelf-templates':'hub-shelf-components')
106.18　界面构造 add　add(row,'div','','hub-shelf-demo hub-readout-demo')
107.5　动态状态 sample.dataset.sample　item.id
108.5　动态状态 sample.inert　true
113.9　界面构造 add　add(section,'p','本次未读取到源码索引。')
115.38　界面构造 add　add(section,'p',s.totals.logic+' 条实现记录。按模块名和文件名检索调用位置。')
117.3　界面构造 add　add(section,'p',s.visual+' 份界面、资源与动效来源，原登记未列入 '+s.unlisted+' 份。')
118.3　界面构造 add　add(section,'p',s.totals.ui+' 条界面记录 · '+s.totals.motion+' 条动效记录 · '+s.totals.review+' 条静态复核线索。逐项实测结果另计。')
127.42　创建或交互 el.replaceChildren
138.18　创建或交互 root.querySelectorAll　'[data-sample]'
```

## matrix-home.cjs

`中枢/AIDEBUG/matrix-home.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
8.14　创建或交互 document.querySelector　'#profile-settings'
9.17　创建或交互 root.querySelector　'.background-actions'
9.67　创建或交互 root.querySelector　'#background-preview'
11.20　创建或交互 root.querySelector　'.memory-preferences,#memory-enabled,#memory-budget'
13.62　创建或交互 actions.querySelectorAll　'button'
23.32　创建或交互 document.querySelector　'.background-source'
28.43　创建或交互 document.querySelectorAll　'.lib-department'
30.29　创建或交互 document.querySelectorAll　'.lib-department'
32.16　创建或交互 document.querySelector　'.lib-filter'
34.14　创建或交互 document.querySelectorAll　'.lib-department'
40.22　创建或交互 document.querySelector　'.task-confirm[open]'
41.44　创建或交互 document.getElementById　'close-library'
```

## menu-check.cjs

`中枢/AIDEBUG/menu-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
14.20　创建或交互 wc.insertCSS　 body { color-scheme:${name}!important;--ui-text:${ink}!important;--ui-text-2:${soft}!important; --ui-text-3:${muted}!important…
26.15　创建或交互 document.querySelector　sel
30.15　创建或交互 focused.querySelector　':scope>.ui-menu-icon'
31.17　创建或交互 document.createElement　'canvas'
36.21　创建或交互 popup.querySelector　'[data-destructive]'
49.12　创建或交互 document.body.classList.contains　'reduce-motion'
90.4　创建或交互 document.querySelector　'.sd-context:popover-open'
90.81　创建或交互 document.querySelector　s
91.3　创建或交互 document.getElementById　'dock-sessions'
101.3　创建或交互 document.querySelector　s
106.28　创建或交互 document.querySelector　s+' [data-rotation]'
109.4　创建或交互 document.querySelector　'.media-choice:popover-open'
109.83　创建或交互 document.querySelector　s
130.63　创建或交互 document.querySelector　'#city-search'
131.31　创建或交互 document.querySelector　'.hub-stage'
```

## motion-samples.css

`中枢/AIDEBUG/motion-samples.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
2.1　样式 .hub-motion-sample
11.1　样式 .hub-motion-sample :where(div,span,dl,dt,dd,code,svg)
12.1　样式 .hub-motion-sample .hms-stage
30.1　样式 .hub-motion-sample .hms-facts
36.1　样式 .hub-motion-sample :is(.hms-term,.hms-value)
37.1　样式 .hub-motion-sample .hms-term
38.1　样式 .hub-motion-sample :is(.hms-symbol,.hms-source)
49.1　样式 .hub-motion-sample .hms-symbol
50.1　样式 .hub-motion-sample :is(.hms-timing,.hms-source)
51.1　样式 .hub-motion-sample .hms-detail
52.1　样式 .hub-motion-sample .hms-track+.hms-track
53.1　样式 .hub-motion-sample :is(.hms-hint,.hms-muted,.hms-reading)
54.1　样式 .hub-motion-sample .hms-hint
55.1　样式 .hub-motion-sample .hms-title
56.1　样式 .hub-motion-sample .hms-icon
57.1　样式 .hub-motion-sample :is(.hms-icon path,.hms-halo)
58.1　样式 .hub-motion-sample :is(.hms-column,.hms-bar)
59.1　样式 .hub-motion-sample .hms-column
60.1　样式 .hub-motion-sample :is(.hms-bar,.hms-pair,.hms-tool,.hms-head,.hms-old,.hms-receipt)
65.1　样式 .hub-motion-sample .hms-bar
66.1　样式 .hub-motion-sample .hms-pair
67.1　样式 .hub-motion-sample .hms-reading
68.1　样式 .hub-motion-sample .hms-thought
69.1　样式 .hub-motion-sample .hms-phrase
70.1　样式 .hub-motion-sample .hms-tool
71.1　样式 .hub-motion-sample .hms-tool+.hms-tool
72.1　样式 .hub-motion-sample .hms-ring
82.1　样式 .hub-motion-sample .hms-ring .hms-icon
83.1　样式 .hub-motion-sample .hms-arc
84.1　样式 .hub-motion-sample .hms-arc circle
85.1　样式 .hub-motion-sample .hms-pulse
92.1　样式 .hub-motion-sample :is(.hms-complete,.hms-changed,.hms-pending)
98.1　样式 .hub-motion-sample :is(.hms-bullet,.hms-complete .hms-icon)
99.1　样式 .hub-motion-sample .hms-complete
100.1　样式 .hub-motion-sample .hms-changed
101.1　样式 .hub-motion-sample .hms-pending
102.1　样式 .hub-motion-sample .hms-stack
103.1　样式 .hub-motion-sample :is(.hms-old,.hms-receipt)
104.1　样式 .hub-motion-sample .hms-old
105.1　样式 .hub-motion-sample .hms-receipt .hms-icon
106.1　样式 .hub-motion-sample .hms-art
112.1　样式 .hub-motion-sample .hms-scene-0
113.3　变量 --hms-sky　#4378ad
113.21　变量 --hms-horizon　#ffe6cf
113.43　变量 --hms-sun　#ffe9bd
114.3　变量 --hms-far　#718ca8
114.21　变量 --hms-near　#304e67
114.40　变量 --hms-water　#7bafc5
116.1　样式 .hub-motion-sample .hms-scene-1
117.3　变量 --hms-sky　#936b87
117.21　变量 --hms-horizon　#ffc097
117.43　变量 --hms-sun　#ffdd9f
118.3　变量 --hms-far　#bb8079
118.21　变量 --hms-near　#5d485d
118.40　变量 --hms-water　#e29c83
120.1　样式 .hub-motion-sample .hms-scene-2
121.3　变量 --hms-sky　#497684
121.21　变量 --hms-horizon　#d9f2de
121.43　变量 --hms-sun　#eeffde
122.3　变量 --hms-far　#87a996
122.21　变量 --hms-near　#2c555b
122.40　变量 --hms-water　#88b4b6
124.1　样式 .hub-motion-sample :is(.hms-strip,.hms-split)
130.1　样式 .hub-motion-sample .hms-thumb
131.1　样式 .hub-motion-sample .hms-thumb .hms-art
132.1　样式 .hub-motion-sample .hms-split
133.1　样式 .hub-motion-sample .hms-split .hms-art
134.1　样式 .hub-motion-sample .hms-chat
141.1　样式 .hub-motion-sample .hms-window
148.1　样式 .hub-motion-sample .hms-head
149.1　样式 .hub-motion-sample .hms-window .hms-art
150.1　样式 .hub-motion-sample .hms-network
151.1　样式 .hub-motion-sample .hms-network-plot
152.1　样式 .hub-motion-sample .hms-legend
153.1　样式 .hub-motion-sample .hms-label
154.1　条件或定义 @container (max-width:245px)
155.3　样式 .hub-motion-sample .hms-facts
156.3　样式 .hub-motion-sample .hms-term:not(:first-child)
157.3　样式 .hub-motion-sample .hms-bar
158.3　样式 .hub-motion-sample .hms-split
```

## motion-samples.mjs

`中枢/AIDEBUG/motion-samples.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
139.14　创建或交互 parent.ownerDocument.createElement　tag
140.3　动态状态 el.className　'hms-'+cls
147.14　创建或交互 doc.createElementNS　tag
148.51　创建或交互 el.setAttribute　key
153.14　创建或交互 svg　parent
155.10　创建或交互 svg　el
164.9　创建或交互 icon　model
167.9　创建或交互 icon　usage
188.19　创建或交互 svg　ring
189.5　创建或交互 svg　outer
190.17　创建或交互 svg　outer
193.19　创建或交互 icon　ring
208.15　创建或交互 icon　row
217.15　创建或交互 svg　parent
219.3　创建或交互 svg　art
220.3　创建或交互 svg　art
225.3　创建或交互 svg　art
226.3　创建或交互 svg　art
227.3　创建或交互 svg　art
228.3　创建或交互 svg　art
262.5　创建或交互 icon　row
272.17　创建或交互 svg　pane
278.10　创建或交互 svg　plot
281.13　创建或交互 svg　plot
282.3　创建或交互 svg　g
283.3　创建或交互 svg　g
302.3　创建或交互 svg　plot
310.16　创建或交互 svg　plot
315.3　创建或交互 svg　plot
316.3　创建或交互 svg　plot
353.16　创建或交互 doc.createElement　'section'
354.3　动态状态 root.className　'hub-motion-sample'
355.3　创建或交互 root.setAttribute　'aria-label'
358.3　动态状态 stage.inert　true
359.3　创建或交互 stage.setAttribute　'aria-hidden'
```

## neural-audit.cjs

`中枢/AIDEBUG/neural-audit.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
12.14　创建或交互 document.getElementById　'hub-view'
12.56　创建或交互 page.querySelector　'.hub-stage'
13.15　创建或交互 stage.querySelector　'.hub-network'
13.56　创建或交互 document.getElementById　'hub-node-card'
14.14　创建或交互 document.getElementById　'hub-doc-view'
14.63　创建或交互 document.body.classList.contains　'reduce-motion'
15.17　创建或交互 graph.querySelectorAll　'.hub-neuron'
20.28　创建或交互 graph.querySelector　'.hub-neuron[data-node="'+CSS.escape(id)+'"]'
33.27　创建或交互 card.querySelector　'.hq-sense-brief strong'
33.79　创建或交互 body.querySelector　'#hub-growth :is(.hg-hero,.hg-empty)'
33.137　创建或交互 body.querySelector　material||'.hub-page-cover,.hub-scene .hv-stage'
35.35　创建或交互 card.querySelector　'.hub-card-name'
35.94　创建或交互 card.querySelector　'.hq-content'
38.22　创建或交互 body.querySelectorAll　'button,a[href],input,select,details,summary,[role=button],[aria-expanded]'
40.18　创建或交互 card.querySelectorAll　'.hub-block-head button'
41.48　创建或交互 card.querySelector　'.hub-card-name'
43.48　创建或交互 back.querySelector　'svg path'
45.27　创建或交互 card.querySelector　'.hub-open-guide,#hub-viz-toggle,#hub-module-toggle'
46.16　创建或交互 body.querySelector　growth?'#hub-growth :is(.hg-hero,.hg-empty)':material||'.hub-inline-facts,.hub-reading,.city-source'
47.79　创建或交互 body.querySelector　'.hq-'+name
49.17　创建或交互 card.querySelector　'.hub-block-head'
55.4　创建或交互 document.body.classList.add　'reduce-motion'
65.12　创建或交互 document.body.classList.toggle　'reduce-motion'
86.12　创建或交互 document.getElementById　'hub-view'
86.50　创建或交互 el.querySelector　'.hub-world'
89.30　创建或交互 el.querySelector　'.hub-volume'
117.13　创建或交互 el.querySelector　'[data-raf-running]'
```

## neural-check.cjs

`中枢/AIDEBUG/neural-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
36.42　创建或交互 document.querySelector　'.hub-neuron[data-node="core.image-service"]'
43.14　创建或交互 document.querySelector　'.hub-route-stop[data-for-node="core.image-service"]'
57.40　创建或交互 document.querySelector　'#hub-view'
66.14　创建或交互 document.querySelector　'.hub-stage'
67.25　创建或交互 stage.querySelectorAll　'.hub-neuron'
73.29　创建或交互 n.querySelector　'.hub-node-ring'
79.15　创建或交互 n.querySelector　'.hub-node-label'
87.33　创建或交互 stage.querySelector　'.hub-neuron[data-node="hub.growth"]'
89.12　创建或交互 growth?.querySelector　cls
93.16　创建或交互 stage.querySelector　'.chip-reading'
93.70　创建或交互 reading?.querySelectorAll　'text'
95.13　创建或交互 stage.querySelector　'[data-heart] .hub-node-ring'
123.15　创建或交互 document.querySelector　'.hub-stage'
126.19　创建或交互 stage.querySelectorAll　'.hub-neuron'
127.31　创建或交互 el.querySelector　'.hub-node-ring'
129.14　创建或交互 el.querySelector　'.hub-node-glyph'
149.15　创建或交互 document.querySelector　'.hub-stage'
149.60　创建或交互 stage.querySelector　'.hub-readout'
150.16　创建或交互 stage.querySelector　'.hub-network'
151.13　创建或交互 stage.querySelector　'.hub-volume'
152.10　创建或交互 stage.querySelectorAll　'.hub-probe-links polygon'
153.10　创建或交互 stage.querySelector　'#hub-node-card'
154.13　创建或交互 readout.querySelectorAll　'.hub-flow b'
155.11　创建或交互 stage.querySelector　'.hub-card-io'
156.18　创建或交互 stage.querySelectorAll　'.hub-direction'
202.3　创建或交互 document.querySelector　'#hub-view .hub-stage'
207.15　创建或交互 document.querySelector　'.hub-stage'
208.15　创建或交互 document.querySelector　'.hub-region[data-current]'
209.14　创建或交互 document.querySelector　'.hub-neuron[data-region][data-zone="runtime.core"] .hub-node-ring'
211.58　创建或交互 document.querySelector　'.hub-network'
256.15　创建或交互 document.querySelector　'.hub-stage'
257.19　创建或交互 document.querySelectorAll　'.hub-route-stop'
277.11　创建或交互 document.querySelector　'#hub-orders'
277.51　创建或交互 document.querySelector　'#hub-node-card'
277.94　创建或交互 d.querySelector　'.hub-block-head'
283.25　创建或交互 document.querySelector　'.hub-metric-hint:not([hidden])'
284.4　创建或交互 document.querySelector　'#hub-orders'
285.3　创建或交互 document.querySelector　'#hub-doc-view .hv-stage'
288.24　创建或交互 document.querySelector　'#hub-view'
296.15　创建或交互 document.querySelector　'.hub-volume'
341.19　创建或交互 stage.querySelectorAll　'.hub-neuron .hub-node-ring'
344.29　创建或交互 stage.querySelectorAll　'.hub-neuron[data-region]'
345.28　创建或交互 el.querySelector　'.hub-node-ring'
346.19　创建或交互 stage.querySelectorAll　'.hub-bank-core'
347.84　创建或交互 el.querySelector　'rect'
382.11　创建或交互 document.querySelector　'.hub-volume'
389.11　创建或交互 document.querySelector　'.hub-volume'
390.19　创建或交互 document.querySelectorAll　'.hub-edges .hub-synapse'
392.29　创建或交互 document.querySelector　'.hub-edges'
394.43　创建或交互 document.querySelectorAll　'.hub-neuron'
411.12　创建或交互 document.querySelector　'.hub-stage'
411.51　创建或交互 el.querySelector　'.hub-volume'
413.62　创建或交互 el.querySelector　'.hub-workbench'
417.15　创建或交互 document.querySelector　'.hub-stage'
427.11　创建或交互 document.querySelector　'.hub-volume'
462.17　创建或交互 document.querySelector　'#hub-view .hub-stage'
```

## neural-chip.mjs

`中枢/AIDEBUG/neural-chip.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs、neural-labels.mjs

```text
104.4　动态状态 group.dataset.health　tone
105.4　创建或交互 group.style.setProperty　'--sense-tone'
107.4　动态状态 reading.style.display　!item||item.id==='feel'&&item.tone==='quiet'?'none':''
110.5　动态状态 reading.dataset.metric　item.kind||item.id
111.5　动态状态 reading.dataset.source　item.node||({task:'core.rpc',team:'link.canvas',art:'core.image-service',service:'link.entry',feel:'hub.sensing'})[item.id]
115.60　创建或交互 group.setAttribute　'aria-description'
172.3　创建或交互 reading.setAttribute　'font-size'
173.3　创建或交互 reading.setAttribute　'visibility'
177.4　创建或交互 labels[i].replaceChildren　...lines.map((line,j)=>make('tspan',{x:0,y:y+font*j*1.24},line))
177.53　界面构造 make　make('tspan',{x:0,y:y+font*j*1.24},line)
183.16　界面构造 make　make('g',{class:'hub-chip','pointer-events':'none','aria-hidden':'true'})
188.3　界面构造 add　add('stop',{offset:'0%','stop-color':'#1e5157'},paint)
189.3　界面构造 add　add('stop',{offset:'100%','stop-color':'#102032'},paint)
190.15　界面构造 add　add('rect',{x:-75,y:-75,width:150,height:150,rx:23,stroke:'var(--sense-tone)',fill:'none','stroke-width':3,opacity:0,class:'chi…
191.3　界面构造 add　add('rect',{x:-74,y:-74,width:148,height:148,rx:22,fill:'url(#hub-chip-fill)'})
192.3　界面构造 add　add('rect',{x:-72,y:-72,width:144,height:144,rx:20,stroke:'var(--sense-tone)',opacity:.34,fill:'none','stroke-width':1.8})
195.4　界面构造 add　add('path',{d:pins,stroke:'var(--sense-tone)','stroke-width':4,'stroke-linecap':'round',opacity:.78})
197.15　界面构造 add　add('path',{class:'chip-trace',d:'M-43 0H-22L-11 -28 4 28 17 -11 23 0H43',stroke:'#fff',fill:'none', 'stroke-width':8,'stroke-l…
199.17　界面构造 add　add('g',{class:'chip-reading'})
200.57　界面构造 add　add('text',{'text-anchor':'middle',class:name},reading)
```

## neural-energy.cjs

`中枢/AIDEBUG/neural-energy.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
16.70　创建或交互 document.createElement　'span'
17.17　创建或交互 document.body.classList.contains　'reduce-motion'
18.3　动态状态 surface.className　'role-ring'
18.33　动态状态 surface.dataset.state　'idle'
19.3　动态状态 surface.style.cssText　'position:fixed;left:120px;top:150px;width:56px;height:56px;z-index:600'
23.58　创建或交互 surface.querySelectorAll　'svg'
24.12　创建或交互 surface.querySelectorAll　'svg.halo-custom'
40.4　动态状态 surface.dataset.state　'tool'
40.33　动态状态 surface.dataset.effect　'terminal'
42.4　创建或交互 document.body.classList.add　'reduce-motion'
43.4　创建或交互 document.body.classList.toggle　'reduce-motion'
44.4　动态状态 surface.dataset.state　'idle'
45.4　动态状态 surface.style.display　'none'
46.22　动态状态 surface.style.display　'block'
50.4　创建或交互 document.body.classList.toggle　'reduce-motion'
76.5　样式 if(mode==='wake')
83.6　样式 return
86.5　样式 if(mode==='portrait')
93.6　样式 return
95.5　样式 if(mode==='resume'&&window[key+'Rim'])
99.5　样式 if(mode==='pause')
101.6　样式 const info=
103.6　样式 const track=
105.6　样式 window.requestAnimationFrame=function(fn)
109.5　样式 if(mode==='resume'&&window[key])
112.25　样式 return
126.20　创建或交互 document.querySelectorAll　'video'
127.22　创建或交互 document.querySelectorAll　'canvas'
157.30　创建或交互 document.createElement　'style'
```

## neural-labels.mjs

`中枢/AIDEBUG/neural-labels.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
109.38　创建或交互 doc.createElement　'div'
110.2　动态状态 layer.className　'hub-route-labels'
110.37　动态状态 layer.hidden　true
115.16　创建或交互 doc.createElement　'button'
115.49　创建或交互 doc.createElement　'span'
116.3　动态状态 lead.className　'hub-route-lead'
117.24　动态状态 button.className　'hub-route-stop'
117.58　动态状态 button.tabIndex　-1
118.3　动态状态 button.dataset.orbitControl　''
118.34　动态状态 button.dataset.forNode　id
119.3　动态状态 button.innerHTML　'<b></b><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><span></span>'
119.21　标记 b
119.28　标记 svg
119.72　标记 path
119.85　标记 span
120.3　动态状态 button.onclick　e=>{e.stopPropagation();open(id);}
121.3　动态状态 button.ondblclick　e=>e.stopPropagation()
126.20　动态状态 layer.hidden　true
160.5　动态状态 button.dataset.caption　key
161.5　动态状态 button.dataset.status　badge
162.20　动态状态 button.dataset.compact　name.length>4?'small':'normal'
164.5　创建或交互 button.setAttribute　'aria-label'
165.5　创建或交互 button.querySelector　'b'
166.5　创建或交互 button.querySelector('path').setAttribute　'd'
166.5　创建或交互 button.querySelector　'path'
167.5　创建或交互 button.querySelector　'span'
168.5　动态状态 button.style.width　box.w+'px'
170.4　动态状态 button.style.transform　transform(box.x,box.y)
171.4　动态状态 lead.style.transform　transform(x+r*Math.cos(angle),y+r*Math.sin(angle))+' rotate('+angle+'rad)'
172.4　动态状态 lead.style.width　length.toFixed(1)+'px'
173.4　动态状态 lead.hidden　length<2
173.25　动态状态 button.hidden　false
175.62　动态状态 button.hidden　lead.hidden=true
175.76　动态状态 lead.hidden　true
176.3　动态状态 layer.hidden　!live.size
176.27　创建或交互 world.toggleAttribute　'data-route'
346.28　创建或交互 title.el.setAttribute　'data-abbreviated'
347.20　创建或交互 title.el.parentNode.querySelector　'.hub-name-lead'
347.82　创建或交互 title.el.parentNode.querySelector　'.hub-node-port'
358.48　创建或交互 title.meta.toggleAttribute　'data-hidden'
375.16　创建或交互 el.parentNode.querySelector　'.hub-name-lead'
377.23　创建或交互 el.ownerDocument.createElementNS　'line'
378.16　创建或交互 part.setAttribute　'class'
379.51　创建或交互 part.setAttribute　attr
383.14　创建或交互 el.parentNode.querySelector　'.hub-node-port'
385.20　创建或交互 el.ownerDocument.createElementNS　'circle'
385.79　创建或交互 dot.setAttribute　'class'
386.7　创建或交互 dot.setAttribute　'cx'
386.45　创建或交互 dot.setAttribute　'cy'
386.83　创建或交互 dot.setAttribute　'r'
393.26　创建或交互 el.setAttribute　'data-abbreviated'
399.38　创建或交互 el.setAttribute　'transform'
```

## neural-load.cjs

`中枢/AIDEBUG/neural-load.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
23.17　创建或交互 document.querySelector　'.hub-volume'
24.29　创建或交互 document.querySelector　'svg.hub-network'
26.20　创建或交互 document.querySelectorAll　'.hub-neuron'
32.20　创建或交互 document.querySelectorAll　'.hub-edges path.hub-synapse'
36.17　创建或交互 document.createElement　'canvas'
```

## neural-renderer.mjs

`中枢/AIDEBUG/neural-renderer.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
574.3　动态状态 canvas.style.width　canvas.style.height=canvas.style.transform=canvas.style.willChange=''
574.22　动态状态 canvas.style.height　canvas.style.transform=canvas.style.willChange=''
574.42　动态状态 canvas.style.transform　canvas.style.willChange=''
574.65　动态状态 canvas.style.willChange　''
594.5　动态状态 canvas.style.width　canvas.width+'px'
594.42　动态状态 canvas.style.height　canvas.height+'px'
594.81　动态状态 canvas.style.willChange　'transform'
627.4　动态状态 canvas.style.width　canvas.width+'px'
627.41　动态状态 canvas.style.height　canvas.height+'px'
628.4　动态状态 canvas.style.willChange　'transform'
629.4　动态状态 canvas.dataset.baseFrame　String(++redraws)
632.3　动态状态 canvas.style.transform　'matrix('+[a,0,0,a,ox+k*atlas.x,oy+k*atlas.y].join(',')+')'
650.2　创建或交互 canvas.addEventListener　'contextlost'
651.2　创建或交互 canvas.addEventListener　'contextrestored'
660.42　动态状态 canvas.dataset.selection　selected
678.5　动态状态 canvas.dataset.baseFrame　String(++redraws)
684.12　创建或交互 canvas.ownerDocument.createElement　'canvas'
684.57　动态状态 overlay.className　'hub-signal-plane'
685.4　创建或交互 overlay.setAttribute　'aria-hidden'
689.4　动态状态 overlay.hidden　!animating
694.3　动态状态 canvas.dataset.frame　String(++frame)
699.4　动态状态 overlay.hidden　true
```

## neural-scene.mjs

`中枢/AIDEBUG/neural-scene.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
55.15　创建或交互 doc.createElement　'span'
55.41　动态状态 marked.className　'hub-status-update'
55.78　创建或交互 marked.setAttribute　'role'
55.115　动态状态 marked.hidden　true
61.2　动态状态 stage.dataset.projection　'planar'
64.38　动态状态 stage.dataset.travel　location
69.3　动态状态 stage.dataset.orbiting　'true'
121.14　动态状态 stage.dataset.station　station
125.27　动态状态 marked.hidden　!text
126.37　动态状态 marked.hidden　true
129.18　创建或交互 svg.querySelectorAll　'[data-trace]'
137.18　创建或交互 svg.querySelectorAll　'.hub-neuron'
137.54　动态状态 n.dataset.trace　set?.has(n.dataset.node)?'on':'off'
138.18　创建或交互 svg.querySelectorAll　'.hub-edges .hub-synapse'
138.66　动态状态 n.dataset.trace　set?.has(n.dataset.from)&&set?.has(n.dataset.to)?'on':'off'
139.3　创建或交互 world.setAttribute　'data-tracing'
143.2　创建或交互 stage.addEventListener　'keydown'
155.2　创建或交互 win.addEventListener　'keyup'
156.2　创建或交互 stage.addEventListener　'focusout'
164.2　创建或交互 win.addEventListener　'blur'
165.2　创建或交互 win.addEventListener　'pagehide'
166.2　创建或交互 stage.addEventListener　'contextmenu'
```

## neural-zoom.mjs

`中枢/AIDEBUG/neural-zoom.mjs`

工程工具 · 原清单未列入 · 直接引用 neural-renderer.mjs

```text
83.4　创建或交互 ctx.drawImage　e.image
```

## operations-check.cjs

`中枢/AIDEBUG/operations-check.cjs`

工程工具 · 原清单未列入

```text
17.18　创建或交互 document.querySelector　expanded?'.chat-layer-fold':'.chat-layer-avatar'
68.11　标记 div.row
68.28　标记 b
68.39　标记 b.number
68.77　标记 div.row.line
68.116　标记 strong
68.139　标记 span.chip
68.171　标记 button
107.64　创建或交互 document.querySelector　'.program-messages'
117.53　创建或交互 document.querySelectorAll　q
119.29　创建或交互 document.querySelector　'.ops-msg:not([hidden])'
125.26　创建或交互 document.querySelectorAll　q
130.31　创建或交互 document.querySelectorAll　'.ops-frame'
131.27　创建或交互 document.querySelector　'.ops-add,.ops-pick,.ops-empty button,.ops-start button,.ops-zoom .canvas-actions,.ops-frame [data-handle=project]'
134.12　创建或交互 document.querySelector　'.ops-project-head'
150.30　创建或交互 document.querySelectorAll　'.ops-frame'
154.27　创建或交互 document.querySelector　'.ops-frame .ops-html button,.ops-frame .ops-module-foot .ops-inline,.ops-frame [data-handle=widget]'
157.15　创建或交互 document.querySelector　project
157.53　创建或交互 document.querySelector　south
159.18　创建或交互 document.querySelector　'.ops-world'
182.15　创建或交互 document.querySelector　s
```

## partners-artist.cjs

`中枢/AIDEBUG/partners-artist.cjs`

工程工具 · 原清单未列入 · 直接引用 partners.cjs

```text
22.26　创建或交互 document.querySelector　'.ws-projects,.ws-plan,.ws-to-artist,.ws-coord'
24.26　创建或交互 document.querySelector　'.partner-route'
27.56　创建或交互 document.querySelector　'.program-messages'
29.26　创建或交互 document.querySelector　'.chat-member-cards button[data-member-id=artist-default]'
32.30　创建或交互 document.querySelector　'.ws-artist'
34.29　创建或交互 document.querySelector　'.ws-artist'
35.29　创建或交互 document.querySelector　'.ws-artist-text'
35.74　创建或交互 document.querySelector　'.ws-agent-model:enabled'
40.12　创建或交互 document.querySelector　'#workspace-module-view'
41.10　创建或交互 document.querySelector　'.ws-mini .chat-layer-name'
42.9　创建或交互 document.querySelector　'.ws-artist-text'
43.10　创建或交互 document.querySelectorAll　'.ws-log .ws-receipt'
44.13　创建或交互 document.querySelector　'.ws-mode,.ws-workflow'
51.76　创建或交互 document.querySelector　'#workspace-module-view'
52.26　创建或交互 document.querySelector　'.program-messages'
54.27　创建或交互 document.querySelector　'.ws-artist-text'
```

## partners-brief.cjs

`中枢/AIDEBUG/partners-brief.cjs`

工程工具 · 原清单未列入 · 直接引用 partners.cjs

```text
71.41　创建或交互 document.querySelector　'.partner-route'
75.73　创建或交互 document.querySelector　'#conversation'
75.138　创建或交互 document.querySelector　'#conversation [data-stop-run]'
```

## partners-members.cjs

`中枢/AIDEBUG/partners-members.cjs`

工程工具 · 原清单未列入 · 直接引用 partners.cjs

```text
65.81　创建或交互 document.querySelector　'#dock-sessions'
65.142　创建或交互 document.querySelector　'#dock-home'
73.22　创建或交互 document.querySelector　'#dock-sessions'
77.15　创建或交互 document.querySelector　s
87.48　创建或交互 document.querySelector　'#conversation-models'
89.92　创建或交互 document.getElementById　'model-display'
107.55　创建或交互 document.querySelector　'#conversation-messages'
107.132　创建或交互 document.querySelector　'#stop'
```

## partners.cjs

`中枢/AIDEBUG/partners.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
8.12　创建或交互 document.querySelector　s
23.14　创建或交互 document.querySelector　'.code-viewport'
24.12　创建或交互 document.querySelector　s
26.36　创建或交互 el.querySelector　'.hub-doc-view'
33.14　创建或交互 document.querySelector　s
34.64　创建或交互 node.querySelectorAll　'.hub-moment'
39.27　创建或交互 document.querySelector　s
45.23　创建或交互 document.querySelector　s
48.28　创建或交互 document.querySelector　'.map-network'
53.24　创建或交互 document.querySelector　s
58.33　创建或交互 document.querySelector　s
69.17　创建或交互 document.querySelector　'.code-detail .canvas-resize'
76.17　创建或交互 document.querySelector　'.canvas-fit'
78.16　创建或交互 document.querySelector　s
82.17　创建或交互 document.querySelector　'.canvas-fit'
84.25　创建或交互 document.querySelector　'#code-module-view :is(.code-projects,.code-chooser,.code-read-source,.map-network button,.code-desk:not([hidden]))'
85.32　创建或交互 document.querySelector　'#code-module-view'
95.14　创建或交互 document.querySelector　'#code-module-view'
96.40　创建或交互 root.querySelector　'.map-file'
96.73　创建或交互 root.querySelector　'.code-detail'
101.14　创建或交互 document.querySelector　'#code-module-view'
102.39　创建或交互 root.querySelectorAll　'.map-step[data-file="address.mjs"]'
102.111　创建或交互 root.querySelector　'.map-network'
225.69　创建或交互 document.querySelector　'#code-module-view'
256.29　创建或交互 document.querySelector　'.partner-route'
262.28　创建或交互 document.querySelector　'.program-reference-chips button,#canvas-mention-list button'
275.140　创建或交互 document.querySelector　'.chat-layer-avatar'
280.7　创建或交互 document.querySelector　'.chat-layer-avatar'
299.23　创建或交互 document.querySelectorAll　'.seat[data-program=executor]'
300.22　创建或交互 seats[0]?.querySelectorAll　'.member-state'
303.68　创建或交互 document.querySelectorAll　'.seat[data-program=workspace]'
304.16　创建或交互 document.querySelectorAll　'.seat[data-program=iris]'
305.16　创建或交互 document.querySelector　'.seat[data-program=iris] svg[data-mark=iris]'
312.62　创建或交互 document.querySelector　'[data-pair-phase=expanded] .pair-detail'
314.19　创建或交互 document.querySelector　'.pair-detail'
315.14　创建或交互 panel.querySelectorAll　'.pair-person'
315.65　创建或交互 panel.querySelectorAll　'.pair-overview'
316.13　创建或交互 panel.querySelectorAll　'.pair-person-title'
326.22　创建或交互 document.querySelector　active?'.chat-layer-fold':'.chat-layer-avatar'
334.21　创建或交互 document.querySelector　exp?'.chat-layer-fold':'.chat-layer-avatar'
345.157　创建或交互 document.querySelectorAll　'.program-messages .chat-entry.user'
345.234　创建或交互 document.querySelector　'.partner-route'
347.35　创建或交互 document.querySelectorAll　'.pair-menu button'
349.27　创建或交互 document.querySelector('.program-messages .chat-entry')?.classList.contains　'user'
349.27　创建或交互 document.querySelector　'.program-messages .chat-entry'
352.63　创建或交互 document.querySelectorAll　'.pair-menu button'
356.22　创建或交互 document.querySelectorAll　'[data-stop-run]'
358.19　创建或交互 document.querySelector　'.pair-menu:popover-open'
375.50　创建或交互 document.querySelector　'.program-messages'
380.44　创建或交互 document.querySelector　'.program-messages'
381.28　创建或交互 document.querySelector　'.partner-route'
390.54　创建或交互 document.querySelector　'.program-messages'
421.41　创建或交互 document.querySelector　'.partner-route'
424.60　创建或交互 document.querySelector　'.program-messages'
426.134　创建或交互 document.querySelector　'.program-messages'
458.65　创建或交互 document.querySelector　'#message:not(:disabled)'
458.117　创建或交互 document.querySelector　'[data-stop-run]'
464.18　创建或交互 document.querySelector　'.chat-layer-avatar'
464.65　创建或交互 document.querySelector　'.chat-layer-tool-ticker:not([hidden])'
467.46　创建或交互 document.querySelector　'.chat-layer-summary'
468.21　创建或交互 document.querySelector　'.chat-layer-live:not([hidden])'
475.22　创建或交互 document.querySelector　'#add-attachment'
481.72　创建或交互 document.querySelector　'.program-messages'
485.61　创建或交互 document.querySelector　'.program-tool-review,.aieyra-tool-stream:not([hidden]) .aieyra-t-row,.chat-layer-tool-ticker:not([hidden])'
485.195　创建或交互 document.querySelector　'.program-messages'
492.16　创建或交互 document.querySelector　'.code-world'
493.14　创建或交互 el.querySelector　'[data-file="address.mjs"]'
493.61　创建或交互 el.querySelector　'svg .map-edge'
494.8　创建或交互 el.querySelectorAll　'.map-step[data-file="address.mjs"]'
494.79　创建或交互 el.querySelector　'header,.map-heading,input,textarea,button,[contenteditable]'
495.8　创建或交互 el.querySelector　'.map-network .map-project'
495.55　创建或交互 el.querySelectorAll　'[data-inspect]'
501.20　创建或交互 document.querySelector　'#code-module-view '+s
530.42　创建或交互 document.querySelector　'.partner-route'
532.42　创建或交互 document.querySelector　'#composer-menu [data-action="role"]'
535.72　创建或交互 document.querySelector　'#conversation'
536.49　创建或交互 document.querySelectorAll　'#conversation-content .chat-entry'
536.120　创建或交互 n.querySelector　'.chat-name'
538.42　创建或交互 document.querySelector　'.partner-route'
542.49　创建或交互 document.querySelectorAll　s
542.87　创建或交互 n.querySelector　'b'
542.120　创建或交互 n.querySelector　'small'
545.17　创建或交互 document.getElementById　'conversation-content'
546.17　创建或交互 root.querySelector　'.member-receipt'
547.13　创建或交互 note?.querySelectorAll　'.chat-member-cards button'
547.78　创建或交互 note.querySelector　'.role-ring,.chat-name'
555.43　创建或交互 document.querySelector　'.ce-video'
555.81　创建或交互 document.querySelector　'.ce-role-tools,.ce-grants'
562.16　创建或交互 document.querySelector　'#conversation'
563.17　创建或交互 box.querySelectorAll　'.chat-entry.user'
569.65　创建或交互 document.getElementById　'conversation'
574.14　创建或交互 document.getElementById　'conversation'
579.14　创建或交互 document.getElementById　'home-return-bottom'
579.62　创建或交互 document.getElementById　'add-attachment'
583.89　创建或交互 document.getElementById　'context-load-more'
590.17　创建或交互 document.getElementById　'conversation'
596.14　创建或交互 document.getElementById　'conversation'
597.26　创建或交互 document.querySelectorAll　'#conversation-content .chat-entry.eyra .role-ring'
600.8　动态状态 el.dataset.foldTest　'yes'
609.61　创建或交互 document.getElementById　'message'
612.14　创建或交互 document.getElementById　'message'
625.18　创建或交互 document.querySelector　'.send-recovery:not([hidden]) button.quiet:not([hidden])'
```

## reading-attachments.cjs

`中枢/AIDEBUG/reading-attachments.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
11.16　创建或交互 document.createElement　'section'
11.55　创建或交互 document.createElement　'div'
11.90　创建或交互 document.createElement　'div'
12.16　创建或交互 document.createElement　'div'
12.55　创建或交互 document.createElement　'div'
13.4　动态状态 panel.style.cssText　'z-index:3000;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,88vw);max-height:88vh;border:1px s…
14.4　动态状态 feed.className　tail.className='chat-messages'
14.19　动态状态 tail.className　'chat-messages'
40.4　创建或交互 window.addEventListener　'eyra-web-reference'
42.15　创建或交互 tail.querySelector　'button.attachment-card'
42.64　创建或交互 tail.querySelector　'.chat-entry.user'
45.7　创建或交互 feed.querySelector　'button.attachment-card'
45.66　创建或交互 feed.querySelector　'.chat-entry.user'
46.53　创建或交互 card.addEventListener　type
60.27　创建或交互 row.querySelectorAll　'.attachment-card'
67.16　创建或交互 feed.querySelector　'button.attachment-card'
72.8　创建或交互 row.querySelector　'.chat-attachments'
74.8　创建或交互 fallback.querySelectorAll　'.chat-file-name'
76.8　创建或交互 draft.querySelectorAll　'.attachment-meta span'
```

## reading-history.cjs

`中枢/AIDEBUG/reading-history.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
8.13　创建或交互 document.createElement　'section'
8.52　创建或交互 document.createElement　'div'
10.2　动态状态 root.style.cssText　'position:fixed;inset:72px 20px 32px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;z-index:1000;padding:12px;backgrou…
11.2　动态状态 feed.className　'chat-messages shared-chat-messages'
20.57　创建或交互 row.querySelector　'button.role-ring'
21.14　创建或交互 button?.querySelector　'.role-face'
21.58　创建或交互 button?.querySelector　'svg.halo'
22.21　创建或交互 button.querySelectorAll　'.halo-tool'
23.18　创建或交互 feed.querySelectorAll　'[data-chat-measured]'
29.6　创建或交互 button.querySelectorAll　'svg.halo-custom'
32.101　创建或交互 button.querySelectorAll　'svg'
35.18　创建或交互 button.querySelector　'svg.halo'
35.63　创建或交互 button.querySelector　'.halo-code'
36.7　创建或交互 button.querySelector　'svg.halo > .halo-tool[data-mark=terminal]'
38.52　创建或交互 row.querySelector　'.role-ring'
41.36　创建或交互 row.querySelector　'.role-face'
41.76　创建或交互 feed.querySelector　'[data-chat-measured]'
43.49　创建或交互 feed.querySelector　'[data-chat-measured]'
44.43　创建或交互 feed.querySelectorAll　'.halo-tool'
```

## reading-scales.cjs

`中枢/AIDEBUG/reading-scales.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
17.16　创建或交互 document.createElement　'section'
17.59　创建或交互 document.createElement　'div'
18.5　动态状态 root.style.cssText　'position:fixed;inset:75px 36px 20px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;display:block;visibility:visible;z…
19.5　动态状态 root.id　'aidebug-history-mixed'
19.37　动态状态 messages.className　'chat-messages'
20.17　创建或交互 document.createElement　'style'
31.21　创建或交互 messages.querySelectorAll　'[data-chat-measured]'
```

## reading.cjs

`中枢/AIDEBUG/reading.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
8.62　创建或交互 document.querySelector　'.ws-artist'
37.18　创建或交互 document.createElement　'section'
37.61　创建或交互 document.createElement　'div'
38.7　动态状态 root.id　'aidebug-reading'
38.33　动态状态 messages.className　'chat-messages'
39.7　动态状态 root.style.cssText　'position:fixed;inset:70px 20px 20px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;z-index:1000;display:block;color:#…
40.19　创建或交互 document.createElement　'style'
76.19　创建或交互 messages.querySelectorAll　'.role-ring'
77.18　创建或交互 messages.querySelectorAll　'*'
78.19　创建或交互 messages.querySelectorAll　'.halo-tool'
79.22　创建或交互 messages.querySelectorAll　'[data-chat-measured]'
92.22　创建或交互 document.createElement　'details'
92.56　动态状态 late.dataset.testReceipt　'tool'
93.25　创建或交互 document.createElement　'summary'
94.24　创建或交互 document.createElement　'pre'
94.84　动态状态 report.style.height　'157px'
96.11　创建或交互 messages.firstElementChild.querySelector　'.chat-main'
99.53　动态状态 img.style.display　'block'
100.11　创建或交互 messages.firstElementChild.querySelector　'.chat-main'
102.24　创建或交互 document.createElement　'canvas'
104.55　动态状态 img.onload　resolve
104.74　动态状态 img.onerror　()=>reject(Error('延迟图片未载入'))
108.18　动态状态 root.style.right　'245px'
109.30　创建或交互 root.querySelector　'[data-test-receipt]'
110.18　动态状态 root.style.right　'20px'
140.51　创建或交互 old.querySelector　'.chat-main img'
173.16　创建或交互 document.createElement　'div'
173.46　动态状态 box.className　'chat-messages'
174.6　动态状态 box.style.cssText　'position:fixed;left:18px;top:92px;display:block;width:520px;padding:12px;z-index:980;background:#192538'
182.49　创建或交互 article.querySelector　'.role-ring'
182.90　创建或交互 ring.querySelector　'.role-face'
182.128　创建或交互 ring.querySelector　'.halo-flow'
185.10　动态状态 ring.style.cssText　';position:relative!important;flex:none!important;display:block!important;width:'+width+'px!important;height:'+width+'px!import…
194.19　创建或交互 article.querySelector　'.chat-text'
196.21　创建或交互 article.querySelector　'.chat-text'
196.76　创建或交互 article.querySelector　'.role-face'
198.54　创建或交互 article.querySelector　'.chat-text'
199.11　创建或交互 article.querySelector　'.chat-name'
200.11　创建或交互 ring.querySelector　'.role-face'
200.52　创建或交互 ring.querySelector　'.halo-flow'
204.83　创建或交互 ring.querySelectorAll　'svg.halo'
204.131　创建或交互 ring.querySelector　'.halo-tool[data-mark=terminal]'
208.22　创建或交互 article.querySelector　'.chat-stop-member'
209.32　动态状态 row.stopRun.id　'b'
210.20　创建或交互 article.querySelector　'.chat-stop-member'
213.73　创建或交互 article.querySelector　'.chat-text'
230.17　创建或交互 document.createElement　'section'
230.60　创建或交互 document.createElement　'div'
231.6　动态状态 root.style.cssText　'position:fixed;inset:15% 12%;overflow:auto;overflow-anchor:none;background:#181e27;color:white;z-index:1200'
232.6　动态状态 messages.className　'chat-messages'
241.6　创建或交互 root.addEventListener　'aieyra:brief-reading'
244.62　创建或交互 messages.children[12].querySelector　'.chat-text'
```

## replays.cjs

`中枢/AIDEBUG/replays.cjs`

工程工具 · 原清单未列入 · 直接引用 office.cjs

```text
40.97　创建或交互 document.getElementById　'dock-sessions'
106.15　创建或交互 document.querySelector　'.ui-topbar-menu'
106.67　创建或交互 root?.querySelectorAll　'[role=menuitemradio]'
110.32　创建或交互 root.querySelector　'.surface-model-list'
111.18　创建或交互 root.querySelector　'.surface-model-list'
114.43　创建或交互 document.getElementById　'status-anchor'
121.62　创建或交互 document.getElementById　'model-display'
156.17　创建或交互 document.querySelector　'.surface-model-search'
156.71　创建或交互 document.querySelector　'.surface-model-title'
160.17　创建或交互 document.querySelectorAll　'.surface-model-item:not([hidden]) .surface-model-name'
162.76　创建或交互 document.querySelector　'.surface-model-empty'
163.91　创建或交互 title.querySelector　'strong'
167.21　创建或交互 document.querySelectorAll　'.surface-model-item > button[role=menuitemradio]'
172.12　创建或交互 zero.nextElementSibling.querySelector　'.sm-ctx-val'
173.12　创建或交互 zero.nextElementSibling.querySelector　'.sm-ctx-max'
174.12　创建或交互 zero.querySelector　'.surface-model-meta'
180.18　创建或交互 drawer?.querySelector　'.sm-ctx-val'
181.20　创建或交互 drawer?.querySelector　'.sm-ctx-edit'
194.25　创建或交互 drawer?.querySelector　'.sm-ctx-max'
195.39　创建或交互 drawer.classList.contains　'surface-model-drawer'
196.17　创建或交互 drawer?.querySelector　'.sm-range'
197.19　创建或交互 drawer?.querySelector　'.sm-btn-confirm'
198.17　创建或交互 drawer?.querySelector　'.sm-proto-badge'
199.16　创建或交互 drawer?.querySelector　'.sm-ctx-val'
205.37　创建或交互 document.querySelector　'.surface-model-drawer:not([hidden]) .sm-btn-confirm'
214.14　创建或交互 document.querySelector　'#model-display'
219.23　创建或交互 document.querySelectorAll　'.surface-model-item > button[role=menuitemradio]'
223.52　创建或交互 drawer.querySelector　'.sm-ctx-val'
223.94　创建或交互 drawer.querySelector　'.sm-ctx-edit'
231.32　创建或交互 document.querySelector　'.surface-model-drawer:not([hidden]) .sm-btn-confirm'
247.22　创建或交互 document.querySelectorAll　'[role=menuitemradio]'
251.17　创建或交互 drawer.querySelector　'.sm-ctx-max'
252.5　创建或交互 drawer.querySelector　'.sm-btn-confirm'
258.14　创建或交互 document.getElementById　'model-name'
258.59　创建或交互 document.getElementById　'model-display'
283.47　创建或交互 document.querySelector　'#model-display'
299.18　创建或交互 document.querySelector　'#tip'
300.65　创建或交互 tip.querySelector　'img'
323.47　创建或交互 document.querySelector　'#account-status'
348.18　创建或交互 document.querySelector　'.notice-panel'
348.62　创建或交互 panel?.querySelector　'summary'
356.17　创建或交互 document.getElementById　'system-bubble'
388.51　创建或交互 document.querySelector　selector
391.14　创建或交互 document.querySelector　selector
412.6　创建或交互 document.getElementById　'dock-sessions'
416.47　创建或交互 document.querySelectorAll　'#panel .hx-page-strip .ui-page-number'
428.63　创建或交互 document.querySelector　sel
430.67　创建或交互 document.querySelector　sel
449.64　创建或交互 document.querySelector　sel
454.47　创建或交互 document.querySelectorAll　'#request-rows tr'
458.34　创建或交互 document.querySelector　sel
461.61　创建或交互 document.querySelectorAll　'#request-rows tr'
464.55　创建或交互 document.querySelectorAll　'#request-rows tr'
466.20　创建或交互 document.getElementById　'request-rows'
471.6　创建或交互 document.querySelector　sel
473.63　创建或交互 document.querySelectorAll　'#request-rows tr'
506.18　创建或交互 document.querySelector　'.theme-picker[open]'
506.69　创建或交互 dialog.querySelector　'.theme-results'
507.23　创建或交互 dialog.querySelectorAll　sel
507.57　创建或交互 dialog.querySelector　'.theme-pages'
516.21　创建或交互 document.querySelectorAll　'.theme-picker[open] .theme-title'
521.46　创建或交互 document.querySelector　'.theme-picker[open]'
521.118　创建或交互 document.querySelector　selector
524.52　创建或交互 button　2
539.31　创建或交互 document.querySelector　s
541.17　创建或交互 button　10
546.18　创建或交互 document.querySelector　'.theme-picker[open] .theme-page-jump'
570.17　创建或交互 document.querySelector　'.theme-picker[open] .theme-status'
585.16　创建或交互 document.querySelector　'#avatar-user-img'
585.66　创建或交互 document.querySelector　'#avatar-user-source'
589.19　创建或交互 document.createElement　'canvas'
599.20　创建或交互 document.querySelector　selector
599.58　创建或交互 document.getElementById　opener.getAttribute('aria-controls')
616.33　创建或交互 document.querySelector　'#settings-body'
625.17　创建或交互 document.querySelector　'.theme-picker[open] .theme-grid[data-category=avatar]'
626.17　创建或交互 grid?.querySelector　'.theme-card'
753.5　创建或交互 owner.setBounds　start
765.22　创建或交互 document.getElementById　'dock-sessions'
772.9　创建或交互 document.body.classList.contains　'workspace-sliding'
775.15　创建或交互 document.querySelector　'#home-inbox .sd-list > [data-key="'+id+'"]'
789.19　创建或交互 document.getElementById　id
790.63　创建或交互 document.getElementById　'model-display'
834.19　创建或交互 document.querySelector　'#model-display'
834.66　创建或交互 control.querySelector　'#model-name'
834.108　创建或交互 control.querySelector　'svg'
835.18　创建或交互 document.querySelector　'#usage-current'
868.22　创建或交互 document.getElementById　'dock-sessions'
873.18　创建或交互 document.getElementById　'document-viewer'
874.20　创建或交互 document.querySelectorAll　'#usage-range-tabs button'
876.21　创建或交互 document.querySelectorAll　'#document-content .usage-tile b'
877.19　创建或交互 document.getElementById　'document-title'
882.33　创建或交互 document.querySelectorAll　'#document-content .usage-bar'
882.105　创建或交互 b.querySelector　'i'
887.15　创建或交互 document.querySelector　'#document-content .usage-follow-tip'
888.36　创建或交互 el.querySelectorAll　'b'
894.15　创建或交互 document.getElementById　'usage-range-tabs'
895.12　创建或交互 document.getElementById　'document-title'
895.82　创建或交互 nav.querySelector　'[aria-selected=true]'
899.61　创建或交互 document.getElementById　'document-title'
908.32　创建或交互 document.body.classList.contains　'reduce-motion'
912.86　创建或交互 document.getElementById　spec.tab
921.7　创建或交互 document.body.classList.toggle　'reduce-motion'
922.20　创建或交互 document.getElementById　tab
923.19　创建或交互 button.querySelector　':scope > svg'
927.8　创建或交互 window.addEventListener　name
946.31　创建或交互 document.querySelector　'#desktop-dock [data-preview-tooltip][aria-describedby]'
950.18　创建或交互 document.querySelector　'img'
951.32　创建或交互 img.classList.contains　'ready'
953.21　创建或交互 img.classList.contains　'face'
954.96　创建或交互 document.body.classList.contains　'reduced'
957.41　创建或交互 document.body.classList.contains　'detached'
963.16　创建或交互 document.getElementById　tab
974.33　创建或交互 document.body.classList.toggle　'reduce-motion'
983.14　创建或交互 document.getElementById　'dock-hub'
983.76　创建或交互 document.getElementById　'dock-link'
1003.15　创建或交互 document.getElementById　'dock-'+s
1015.20　创建或交互 document.getElementById　'dock-'+id
1016.18　创建或交互 document.getElementById　'dock-sessions'
1041.18　创建或交互 document.getElementById　'route-title'
1042.22　创建或交互 dock.querySelectorAll　'button'
1045.82　创建或交互 document.querySelector　'#tip.program-preview'
1045.210　创建或交互 t.querySelector　'img'
1047.85　创建或交互 document.querySelector　'#tip.program-preview img[data-frame=captured]'
1058.81　创建或交互 document.querySelector　'.program-preview img'
1088.13　创建或交互 document.getElementById　'aieyra-status'
1089.13　创建或交互 document.getElementById　'aieyra-sync'
1090.14　创建或交互 document.getElementById　'aieyra-sync'
1124.18　创建或交互 document.querySelector　'#tip'
1127.17　创建或交互 panel.querySelectorAll　'dd'
1152.5　创建或交互 window.addEventListener　'error'
1166.16　创建或交互 document.getElementById　'desktop-dock'
1167.16　创建或交互 dock.querySelectorAll　'button'
1178.50　创建或交互 document.getElementById　'account-status'
1182.48　创建或交互 document.getElementById　'account-status'
1186.71　创建或交互 document.getElementById　'tip'
1214.17　创建或交互 document.getElementById　'system-slot'
1215.23　创建或交互 document.getElementById　'session-indicators'
1217.7　动态状态 slot.hidden　false
1217.25　动态状态 indicators.dataset.unconfigured　'true'
1218.22　创建或交互 document.getElementById　id
1222.7　动态状态 slot.hidden　hidden
1224.12　动态状态 indicators.dataset.unconfigured　before
1243.16　创建或交互 document.getElementById　'system-slot'
1244.18　创建或交互 document.getElementById　'system-bubble'
1245.19　创建或交互 document.getElementById　'system-alert-preview'
1246.20　创建或交互 document.getElementById　'system-alert-close'
1250.51　创建或交互 document.getElementById　'composer'
1251.15　创建或交互 document.getElementById　'status-anchor'
1256.15　创建或交互 document.getElementById　'system-popover'
1257.21　创建或交互 document.querySelectorAll　'#system-popover .system-entry'
1259.5　创建或交互 items[0].querySelector　'summary'
1263.21　创建或交互 document.querySelectorAll　'#system-popover .system-entry'
1264.31　创建或交互 document.getElementById　'system-hover-card'
1264.80　创建或交互 document.getElementById　'system-popover'
1266.21　创建或交互 first.querySelector　'.system-title'
1267.20　创建或交互 first.querySelector　'summary time'
1270.65　创建或交互 first.querySelector　'.system-title'
1270.141　创建或交互 first.querySelector　'.system-sev-dot'
1270.275　创建或交互 card.querySelector　'.shc-level'
1270.332　创建或交互 card.querySelector　'.shc-reason'
1277.15　创建或交互 document.getElementById　'system-popover'
1294.26　创建或交互 document.querySelector　s
1302.18　创建或交互 document.getElementById　id
1302.56　创建或交互 page.querySelectorAll　'textarea,input:not([type=hidden])'
1303.26　创建或交互 document.querySelector　'#usage-anchor'
1311.27　创建或交互 document.querySelector　'#usage-anchor'
1318.15　创建或交互 document.querySelector　'body > #document-viewer[data-kind=usage]:popover-open'
1327.53　创建或交互 document.querySelector　'#usage-range-tabs [aria-selected=true]'
1333.89　创建或交互 document.getElementById　document.body.dataset.view
1337.16　创建或交互 document.querySelector　'#document-viewer:popover-open'
1369.14　创建或交互 document.querySelector　'#home-inbox [data-key="person:'+key+'"]'
1382.113　创建或交互 document.querySelector　'#dock-sessions'
1408.21　创建或交互 document.querySelector　'#sd-tab-'+tab
1409.19　创建或交互 document.querySelectorAll　'.sd-tabs [aria-selected=true]'
1410.44　创建或交互 document.querySelectorAll　'.sd-picker:popover-open [data-contact]'
1418.17　创建或交互 document.getElementById　id
1418.109　创建或交互 document.querySelector　'.sd-tabs'
1418.154　创建或交互 document.querySelector　'.session-drawer-head'
1419.22　创建或交互 document.querySelector　'#sd-find,#sd-filter'
1426.40　创建或交互 document.querySelector　'#home-inbox .sd-list .sd-row'
1430.17　创建或交互 document.querySelector　'.gr-room'
1434.40　创建或交互 document.querySelector　'.gr-room form'
1434.88　创建或交互 document.querySelector　'.gr-room .gr-empty'
1441.71　创建或交互 document.querySelector　sel
1451.67　创建或交互 document.getElementById　'dock-sessions'
1453.44　创建或交互 document.querySelector　'.gr-room'
1453.99　创建或交互 document.querySelector　'[data-card],[data-track]'
1457.47　创建或交互 document.querySelector　'#group-view .gv-composer'
1459.55　创建或交互 document.getElementById　'dock-sessions'
1468.50　创建或交互 document.querySelector　'#contacts-view [data-growth-team]'
1472.16　创建或交互 document.querySelector　'#home-inbox .sd-list'
1473.14　创建或交互 list.querySelector　'[data-group="'+g1+'"]'
1473.61　创建或交互 list.querySelector　'[data-group="'+g2+'"]'
1476.21　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
1477.22　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
1482.59　创建或交互 document.querySelector　'#home-inbox [data-group="'+g1+'"]'
1489.13　创建或交互 document.querySelector　'.group-editor[open]'
1490.16　创建或交互 d?.querySelector　'.ge-face'
1491.17　创建或交互 d?.querySelector　'.ge-face .group-face'
1492.19　创建或交互 d?.querySelector　'.ce-foot-actions'
1493.17　创建或交互 d?.querySelector　'.ge-face .ce-avatar-cue'
1502.18　创建或交互 document.getElementById　'screen'
1508.70　创建或交互 document.querySelector　'#group-view .gv-composer textarea'
1510.14　创建或交互 document.querySelector　'#group-view .gv-composer textarea'
1511.15　创建或交互 document.querySelector　'#group-view .gv-mention'
1514.22　创建或交互 pop.querySelectorAll　'.gv-pick'
1518.21　创建或交互 pop.querySelectorAll　'.gv-pick'
1528.59　创建或交互 document.querySelector　'#group-members'
1528.121　创建或交互 document.querySelector　'#group-view .gv-back'
1530.40　创建或交互 document.querySelector　'#group-members'
1535.21　创建或交互 document.querySelector　'#home-inbox [data-folder="aieyra-growth"]'
1536.16　创建或交互 document.querySelector　'#home-inbox [data-folder="aieyra-team"]'
1543.18　创建或交互 document.querySelectorAll　'.sd-tabs [role=tab]'
1544.36　创建或交互 n?.querySelector　'.sd-folder-name'
1545.85　创建或交互 document.querySelector　'[data-folder="aieyra-work-team"]'
1545.158　创建或交互 n.querySelector　'.sd-name'
1546.37　创建或交互 n.querySelector　'.sd-person-open'
1546.74　创建或交互 n.querySelector　'.sd-person-actions'
1555.48　创建或交互 document.querySelector　'.contact-bio:not([hidden]),.session-preview:not([hidden])'
1573.13　创建或交互 document.querySelector　'.contact-editor[open]'
1574.16　创建或交互 d.querySelector　'.ce-foot'
1574.50　创建或交互 d.querySelector　'#ce-page-api .ce-model'
1574.99　创建或交互 foot?.querySelector　'.ce-cancel'
1574.138　创建或交互 foot?.querySelector　'.ce-save'
1575.23　创建或交互 d.querySelectorAll　'.ce-effects-grid .ce-effect-field'
1576.15　创建或交互 d.querySelector　'.ce-delete'
1578.21　创建或交互 d.querySelectorAll　'.ce-pages [role=tab]'
1579.60　创建或交互 d.querySelectorAll　'.ce-page:not([hidden])'
1580.23　创建或交互 d.querySelectorAll　'.ce-page:not([hidden]),.ce-shell,.ce-foot'
1583.25　创建或交互 d.querySelectorAll　'.ce-menu .ce-option'
1585.9　创建或交互 d.querySelector　'.ce-menu'
1586.5　创建或交互 d.querySelector　'#ce-tab-appearance'
1587.24　创建或交互 d.querySelectorAll　'.ce-mode-btn'
1588.23　创建或交互 d.querySelector　'.ce-id .role-ring'
1592.27　创建或交互 d.querySelector　'.ce-preview-thought'
1596.22　创建或交互 d.querySelector　'.ce-preview-status'
1603.74　创建或交互 document.querySelector　'.ce-profile[open]'
1603.144　创建或交互 document.querySelector　selector
1607.13　创建或交互 document.querySelector　sel
1609.22　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
1610.5　创建或交互 document.querySelector　'.sd-context:popover-open'
1628.15　创建或交互 document.querySelector　'#conversation-scroll > .program-empty-identity:not([hidden])'
1629.16　创建或交互 box?.querySelector　'.role-ring svg.halo'
1629.63　创建或交互 box?.querySelector　'.chat-name'
1633.16　创建或交互 document.querySelector　'.program-empty-identity'
1635.37　创建或交互 box?.querySelector　'svg.halo'
1635.76　创建或交互 document.querySelectorAll　'#conversation-messages .chat-entry'
1642.87　创建或交互 document.querySelector　'.chat-layer-fold'
1642.138　创建或交互 document.querySelector　'.chat-layer-mini'
1652.62　创建或交互 document.querySelectorAll　'#os-launcher button'
1662.34　创建或交互 document.querySelector　sel
1664.109　创建或交互 document.getElementById　'system-windows'
1667.13　创建或交互 document.querySelector　sel
1681.39　创建或交互 document.querySelectorAll　'#home-inbox .sd-list > .sd-row'
1697.13　创建或交互 document.querySelectorAll　'textarea,[contenteditable=true]'
1712.57　创建或交互 document.querySelector　'#eyra-trigger'
1716.14　创建或交互 doc.querySelector　'#eyra-trigger'
1716.83　创建或交互 doc.querySelector　'.eyra-home-firework'
1716.130　创建或交互 layer?.querySelector　'.eyra-firework-spark'
1720.16　创建或交互 doc.querySelectorAll　'.pulsar-layer'
1721.12　创建或交互 doc.querySelector　'#screen .chat-layer-mini'
1723.24　创建或交互 doc.querySelector　'#dock-home'
1723.93　创建或交互 doc.body.classList.contains　'session-drawer-open'
1729.55　创建或交互 document.querySelector　'#dock-home'
1753.49　创建或交互 document.querySelector　sel
1761.13　创建或交互 document.querySelector　'#message'
1763.46　创建或交互 document.querySelector　'#dock-sessions'
1765.33　创建或交互 document.querySelector　'#message'
1772.19　创建或交互 document.getElementById　id
1776.40　创建或交互 document.querySelector　'#screen>.chat-layer-fold'
1779.46　创建或交互 document.querySelector　'#message'
1781.46　创建或交互 document.querySelector　'.eyra-home-firework'
1784.46　创建或交互 document.querySelector　'#message'
1794.46　创建或交互 document.querySelectorAll　'.eyra-home-firework'
1797.34　创建或交互 document.body.classList.add　'reduce-motion'
1799.43　创建或交互 document.body.classList.remove　'reduce-motion'
1805.18　创建或交互 document.getElementById　'dock-home'
1807.57　创建或交互 document.body.classList.contains　'workspace-sliding'
1808.23　创建或交互 document.getElementById　'view-surface'
1818.46　创建或交互 document.querySelector　'#message'
1823.56　创建或交互 document.getElementById　'display-name'
1824.33　创建或交互 document.getElementById　'display-name'
1834.59　创建或交互 document.querySelector　'#dock-home'
1834.129　创建或交互 document.querySelector　'#api-bubble'
1836.49　创建或交互 document.querySelector　'#api-bubble'
1836.113　创建或交互 document.querySelector　'#desktop-dock'
1839.44　创建或交互 document.getElementById　'status-anchor'
1868.14　创建或交互 document.querySelector　'.ce-profile[open]'
1868.63　创建或交互 d.querySelector　'.ce-page:not([hidden])'
1868.110　创建或交互 d.querySelector　'.ce-foot'
1870.87　创建或交互 d.querySelector　'.ce-shell'
1907.11　创建或交互 document.querySelector　q
1909.16　创建或交互 n.querySelector　'svg.halo'
1909.99　创建或交互 n.querySelector　'.halo-edge'
1912.35　创建或交互 document.getElementById　'dock-sessions'
1925.53　创建或交互 document.querySelector　selector+' select'
1932.58　创建或交互 document.querySelector　'#look-status'
1943.56　创建或交互 document.querySelector　'.ce-ring'
1984.17　创建或交互 document.createElement　'canvas'
1992.9　创建或交互 document.querySelector　'#user-ring-colors [aria-pressed=true]'
```
