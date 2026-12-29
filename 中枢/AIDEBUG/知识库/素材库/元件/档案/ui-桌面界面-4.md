# 界面 · 桌面界面 · 4

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
680.1　样式 #composer .paste-review
681.1　样式 body #composer::before
682.1　样式 #input-caret
683.1　样式 body #composer:not(.has-text) #input-caret
684.1　样式 :is(#voice,.team-voice-text).streaming::after
685.1　样式 #message
686.1　样式 #composer.focused #message
687.1　样式 #message::placeholder
688.1　样式 .transcript-command, .transcript-output
689.1　样式 .transcript-state
690.1　条件或定义 @supports (caret-animation:manual)
691.1　样式 #message
692.1　条件或定义 @keyframes input-caret-blink
693.3　样式 0%
694.3　样式 100%
697.1　样式 body #back-to-live, body.composer-open #back-to-live
698.1　样式 body #work.compact-terminal:not(.terminal-expanded)
699.1　样式 body #live-terminal
700.1　样式 #live-terminal > header
701.1　样式 #terminal-content
702.1　样式 #live-terminal[data-active="true"] #terminal-status
703.1　样式 .transcript-command
704.1　样式 .transcript-output
705.1　样式 body #task-plan
706.1　样式 body #task-plan > .tool-view
707.1　样式 .activity-content
708.1　样式 .activity-content pre
709.1　样式 .activity-content h3
710.1　样式 .activity-content .code-lines
711.1　样式 .activity-outcome
712.1　样式 .activity-outcome.error
713.1　样式 body #task-plan
714.1　样式 body #task-plan > .task-progress
715.1　样式 #work
716.1　样式 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status
717.1　条件或定义 @media (max-width: 900px)
718.1　样式 body #conversation
719.1　样式 body #composer, body.panel-open.composer-open #composer
721.1　条件或定义 @media (max-height: 620px)
722.1　样式 body #composer, body.panel-open.composer-open #composer
723.1　样式 #input-caret
724.1　样式 body #task-plan
726.1　条件或定义 @media (prefers-reduced-motion: reduce)
727.1　样式 *, ::before, ::after
729.1　样式 .reduce-motion *, .reduce-motion ::before, .reduce-motion ::after
730.1　样式 body #screen
731.1　样式 body #task-plan .plan-phases
732.1　样式 body #task-plan .plan-steps li
733.1　样式 body #task-plan .plan-objective
734.1　样式 #thought strong
735.1　样式 #thought p
736.1　条件或定义 @media (max-width: 600px)
737.1　样式 body #screen
738.1　样式 body #task-plan
739.1　样式 body #composer
740.1　样式 body :is(#voice,.team-voice-text), body :is(#voice,.team-voice-text).fast-stream
742.1　条件或定义 @media (max-height: 450px)
743.1　样式 body #conversation
744.1　样式 body #task-plan .plan-phases
745.1　样式 body #composer
747.1　条件或定义 @media (max-width: 900px) and (max-height: 450px)
748.1　样式 body #conversation
749.1　样式 body
750.1　样式 body .bottom-bar
751.1　样式 body .bubble-slot small
752.1　样式 body .stop-button
753.1　样式 body #composer
755.1　样式 #restore-prompts-dialog
756.1　样式 #restore-prompts-dialog[open], #restore-prompts-dialog[open]::backdrop
757.1　样式 #restore-prompts-dialog::backdrop
758.1　样式 #restore-prompts-dialog button
759.1　样式 #restore-prompts-dialog #confirm-restore-prompts
760.1　条件或定义 @media (max-width: 600px)
761.1　样式 .settings-tabs
762.1　样式 .settings-tabs button
764.1　样式 body #emergence
765.1　样式 body #live-actions
766.1　样式 body :is(#presence,.role-instrument)
767.1　样式 body #live-current
768.1　样式 body #eyra-name
769.1　样式 body :is(#answer-stage,.team-voice)
770.1　样式 body #presence-caption
771.1　样式 body #reconnect
772.1　样式 .recent-action
773.1　样式 .recent-action p
774.1　样式 .recent-action, .recent-body
775.1　样式 .recent-action.retiring
776.1　样式 .recent-body.retiring
777.1　样式 .recent-action strong
778.1　样式 #live-current .recent-action
779.1　样式 #live-actions .recent-action
780.1　样式 #live-body-history
781.1　样式 .recent-body
782.1　样式 .recent-body p
783.1　条件或定义 @keyframes recent-enter
784.3　样式 0%
785.3　样式 100%
787.1　条件或定义 @keyframes narration-enter
788.3　样式 0%
789.3　样式 100%
791.1　样式 body[data-canvas-mode="sent"] #conversation-content
792.1　样式 body[data-canvas-mode="sent"] .canvas-message.user
793.1　样式 body #task-plan.plan-folded
794.1　样式 body #task-plan.plan-folded .plan-objective, body #task-plan.plan-folded .plan-phase h4, body #task-plan.plan-folded .step-reason, body #task-plan.plan-folded .step-evidence, body #task-plan.plan-folded …
795.1　样式 body #task-plan.plan-folded .plan-steps li.completed
796.1　样式 body #task-plan.plan-folded .plan-phases
797.1　样式 .brand-state-slot
798.1　样式 body[data-density="minimal"] #live-actions, body[data-density="minimal"] #live-current
799.1　样式 body[data-density="minimal"] #emergence
800.1　样式 body[data-density="minimal"] :is(#answer-stage,.team-voice)
801.1　样式 body[data-density="minimal"] :is(#presence,.role-instrument)
802.1　样式 body[data-density="minimal"] #screen
803.1　样式 body[data-density="minimal"] #conversation
804.1　样式 body[data-density="minimal"] #input-dock
805.1　样式 body[data-density="minimal"] .brand-state-slot
806.1　样式 body #eyra-name
807.1　样式 body[data-canvas-mode="live"] #conversation #emergence
808.1　样式 body[data-canvas-mode="live"][data-density="compact"] #conversation #emergence
809.1　样式 body[data-canvas-mode="live"] #live-actions
810.1　样式 #live-actions .recent-action
811.1　样式 #live-actions .recent-action.retiring
812.1　样式 #live-actions .recent-action p
813.1　样式 #live-current .recent-action
814.1　样式 .recent-action[role="button"]
815.1　样式 .recent-action[role="button"]:focus-visible
816.1　样式 body[data-canvas-mode="live"][data-density="minimal"] #conversation #emergence
817.1　样式 :root
817.9　变量 --eyra-light　#ededed
817.32　变量 --glass　rgba(12,12,12,.97)
818.1　样式 body
818.8　变量 --titlebar-height　54px
818.33　变量 --footer-height　64px
819.1　样式 body.has-task-tabs
820.1　样式 body #bottom-bar
821.1　样式 #task-tabs
822.1　样式 #task-tabs[hidden]
823.1　样式 #task-tabs button
824.1　样式 #task-tabs button[aria-selected="true"]
825.1　样式 #task-tabs button[data-state="running"]::before, #task-tabs button[data-state="queued"]::before
826.1　样式 #task-tabs button:focus-visible
827.1　样式 body .brand #brand-status
828.1　样式 body .brand #brand-model:not([hidden])
829.1　样式 body .brand #brand-title
830.1　样式 body .brand[data-working="true"] #brand-title
831.1　样式 body :is(#presence,.role-instrument)
832.1　条件或定义 @keyframes eyra-emerge
833.3　样式 0%
834.3　样式 100%
836.1　样式 body #emergence, body[data-canvas-mode="live"] #conversation #emergence, body[data-canvas-mode="live"][data-density] #conversation #emergence
837.1　样式 body #live-actions
838.1　样式 body #live-actions .recent-action
839.1　样式 body #live-actions .recent-action p
840.1　样式 body #live-actions .recent-action.retiring
841.1　样式 body #live-current, body #presence-label, body #eyra-name
842.1　样式 body #presence-label
843.1　样式 body #presence-label.absorbed
844.1　样式 body #live-current:not(:empty)
845.1　样式 body #presence-label:not(.absorbed) ~ #live-current
846.1　样式 body[data-density="minimal"] #live-current
847.1　样式 body[data-density="minimal"] #live-current[hidden]
848.1　样式 body[data-density="minimal"] :is(#answer-stage,.team-voice)
849.1　样式 body .recent-action, body .recent-body, body .canvas-message
850.1　样式 body .recent-action.retiring, body .recent-body.retiring, body #work.retiring
851.1　样式 body :is(#voice,.team-voice-text), body #live-body-history
852.1　样式 body :is(#voice,.team-voice-text) p
853.1　样式 body #screen
853.46　变量 --canvas-width　100%
854.1　样式 body #live-terminal
855.1　样式 body #work:not(.terminal-expanded) #terminal-content
856.1　样式 body #terminal-content
857.1　样式 body #work.manually-folded .transcript-command, body #work.manually-folded .transcript-output
858.1　样式 .transcript-summary
859.1　样式 .terminal-entry:not(.summarized) .transcript-summary
860.1　样式 .terminal-entry.summarized
861.1　样式 .terminal-entry.summarized .transcript-summary
862.1　样式 .terminal-entry.summarized .transcript-state
863.1　样式 .terminal-entry[data-typing="true"] .transcript-command::after, .terminal-entry[data-typing="false"][data-streaming="true"] .transcript-output::after
864.1　样式 body .bubble .bubble-ring
865.1　样式 body .bubble
866.1　样式 body .bubble.unread
867.1　样式 #document-count
868.1　样式 #document-count:empty
869.1　样式 .report-read-status
870.1　样式 .report-mark-read
871.1　样式 body #document-slot #document-bubble
872.1　样式 #document-bubble > svg
873.1　样式 .report-entry-label
874.1　样式 body #bottom-bar, body #bubbles
875.1　样式 body #bubbles, body #document-slot
876.1　样式 body #usage-anchor
877.1　样式 body #usage-anchor > span
878.1　样式 body #document-list
879.1　样式 .report-tab
880.1　样式 .report-tab[data-selected="true"]
881.1　样式 .report-tab-title
882.1　样式 .report-tab-close
883.1　样式 #startup-skip
884.1　样式 #startup-error
885.1　条件或定义 @media (max-width: 760px)
886.1　样式 body #usage-anchor
887.1　样式 body #bottom-bar
889.1　样式 #pin-document[aria-pressed="true"]
890.1　样式 .document-header h2
891.1　样式 body dialog, body #login-dialog
892.1　样式 body dialog::backdrop
893.1　样式 body dialog .icon-button
894.1　样式 body #document-content
895.1　样式 body dialog[open]
896.1　样式 body dialog[open]:modal :is(#document-content,#settings-body)
897.1　样式 body #panel-content, body #tool-detail
898.1　样式 body #panel-content .bubble
899.1　样式 body.panel-open #screen, body.panel-open #composer
900.1　样式 #startup
901.1　样式 #startup h1
902.1　样式 #startup-copy
903.1　样式 .startup-halo
904.1　样式 .startup-edge
905.1　样式 .startup-ripple
906.1　样式 #startup[data-phase="offline"] .startup-ripple
907.1　样式 #startup-error
908.1　样式 #startup-actions
909.1　样式 body.startup-pending #screen, body.startup-pending #bottom-bar, body.startup-pending #stop
910.1　样式 body #startup[hidden]
911.1　条件或定义 @media (max-width: 780px)
912.1　样式 body #live-actions
913.1　样式 body #onboarding
915.1　条件或定义 @media (prefers-reduced-motion: reduce)
916.1　样式 .startup-ripple, body :is(#presence,.role-instrument) .halo *, body .transcript-command::after, body .transcript-output::after
918.1　样式 body.reduce-motion *, body.reduce-motion ::after
919.1　样式 body #live-actions, body #live-body-history
920.1　样式 body :is(#answer-stage,.team-voice)
921.1　样式 body #conversation
922.1　样式 body #live-history-controls
923.1　样式 body #live-history-controls[hidden], body #live-history[hidden]
924.1　样式 #live-history-status
925.1　样式 #live-history
926.1　样式 body #live-history .canvas-message
927.1　样式 body #task-plan .step-mark
928.1　样式 body #task-plan .completed .step-mark
929.1　条件或定义 @media (max-width: 780px)
930.1　样式 body #emergence, body[data-canvas-mode="live"] #conversation #emergence, body[data-canvas-mode="live"][data-density] #conversation #emergence
932.1　样式 body #screen #conversation
933.1　样式 body #screen #conversation #emergence
934.1　样式 body #conversation .presence-header
935.1　样式 body.history-expanded #conversation .presence-header
936.1　样式 body :is(#presence,.role-instrument)
937.1　样式 body #presence-label, body #eyra-name, body #live-current
938.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)
939.1　样式 body[data-conversation-mode="chat"] #screen #conversation
940.1　样式 body[data-conversation-mode="chat"] #conversation::-webkit-scrollbar
941.1　样式 body[data-conversation-mode="chat"] #screen #conversation #emergence
942.1　样式 body[data-conversation-mode="chat"] #screen #conversation :is(#answer-stage,.team-voice)
943.1　样式 body[data-conversation-mode="chat"] #conversation-content
944.1　样式 body[data-conversation-mode="work"] #conversation-content
945.1　样式 body.history-expanded #screen #conversation
946.1　样式 body.history-expanded #screen #conversation #emergence
947.1　样式 body.history-expanded #screen #conversation :is(#answer-stage,.team-voice)
948.1　样式 body #back-to-live
949.1　样式 body #live-current
950.1　样式 body #live-current .current-thought
951.1　样式 body #task-plan .plan-steps li
952.1　样式 html, body, body *
953.1　样式 ::-webkit-scrollbar
954.1　样式 .soft-scroll
954.16　变量 --fade-top　0px
954.33　变量 --fade-bottom　0px
955.1　样式 body #live-current
956.1　样式 body #live-current .current-thought
957.1　样式 body #live-history-controls, body #live-history, body #back-to-live
958.1　样式 body #task-plan .plan-count
959.1　样式 body #terminal-content
960.1　样式 .terminal-reading
961.1　样式 .terminal-current
962.1　样式 .terminal-reading[hidden]
963.1　样式 body .terminal-entry
964.1　样式 body .terminal-entry.summarized
965.1　样式 .transcript-head
966.1　样式 .transcript-head .transcript-summary
967.1　样式 .transcript-close
968.1　样式 .transcript-detail
969.1　样式 body .terminal-entry .transcript-detail
970.1　样式 body .terminal-entry.summarized .transcript-detail
971.1　样式 body .terminal-entry[data-reading="true"] .transcript-command, body .terminal-entry[data-reading="true"] .transcript-output
972.1　样式 body .transcript-state
973.1　样式 body .receipt-navigation, body .history-navigation
974.1　样式 body .receipt-navigation[hidden]
975.1　样式 body .receipt-navigation button, body .history-navigation button
976.1　样式 body .history-page
977.1　样式 body .history-entry
978.1　样式 body .history-heading
979.1　样式 body .history-heading strong
980.1　样式 body .history-heading small
981.1　样式 body .history-receipt
982.1　样式 body .history-message
983.1　样式 body .history-receipt pre
984.1　样式 body #bubbles, body #bottom-bar
985.1　样式 body #usage-anchor
986.1　样式 body #document-slot
987.1　样式 body #document-slot[hidden]
988.1　样式 body #document-slot .bubble
```

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
989.1　样式 body #document-slot .bubble svg
990.1　样式 body #document-slot .bubble.unread
991.1　条件或定义 @keyframes message-unread
992.3　样式 0%, 100%
993.3　样式 50%
995.1　样式 body.reduce-motion #document-slot .bubble.unread
996.1　条件或定义 @media (prefers-reduced-motion: reduce)
997.1　样式 body #document-slot .bubble.unread
998.1　样式 .terminal-entry
1000.1　条件或定义 @media (max-width: 780px)
1001.1　样式 body #conversation .presence-header
1002.1　样式 body :is(#presence,.role-instrument)
1003.1　样式 body #terminal-content[data-reading="true"]
1005.1　条件或定义 @media (max-width: 780px) and (max-height: 540px)
1006.1　样式 body
1006.8　变量 --titlebar-height　44px
1006.33　变量 --footer-height　60px
1007.1　样式 body #conversation .presence-header
1008.1　样式 body :is(#presence,.role-instrument)
1009.1　样式 body #composer, body.composer-open #composer
1010.1　样式 body #terminal-content
1012.1　样式 body #document-slot .message-circle .bubble-ring
1013.1　样式 body #document-slot .message-circle
1014.1　样式 body #document-slot
1015.1　样式 body #document-content, body #panel-content, body .detail-scene, body .settings-content
1016.1　样式 body #task-plan .plan-objective, body #task-plan .plan-reason
1017.1　样式 body #document-slot .message-circle.retiring
1018.1　样式 #eyra-avatar
1019.1　样式 :is(#presence,.role-instrument).avatar-visible #eyra-avatar
1020.1　样式 #eyra-avatar-preview
1021.1　样式 #eyra-avatar-preview img
1022.1　样式 #profile-settings .profile-identities
1023.1　样式 #profile-settings .profile-edit
1024.1　样式 #profile-settings .profile-edit > label
1025.1　样式 #profile-settings .avatar-picker
1026.1　样式 #profile-settings .profile-intro
1027.1　样式 #background-preview
1028.1　样式 #background-preview.has-background::before
1029.1　样式 .background-placeholder
1030.1　样式 .has-background .background-placeholder
1031.1　样式 #choose-background
1032.1　样式 #background-parameters
1033.1　样式 #background-parameters[hidden]
1034.1　样式 #background-parameters label
1035.1　样式 #background-parameters output
1036.1　样式 #background-parameters input
1037.1　样式 #background-parameters input::-webkit-slider-runnable-track
1038.1　样式 #background-parameters input::-webkit-slider-thumb
1039.1　样式 #background-parameters input:focus-visible
1040.1　样式 #profile-settings .profile-actions
1041.1　样式 #clear-profile, #save-profile
1042.1　样式 #workspace-background
1043.1　样式 body.custom-background
1044.1　样式 body.custom-background #workspace-background::after
1045.1　样式 body.custom-background :is(#status-anchor,#bottom-bar,#task-tabs)
1046.1　样式 body.custom-background #onboarding
1047.1　样式 body.custom-background #conversation
1048.1　样式 body.custom-background #message
1049.1　样式 body.custom-background #work
1050.1　样式 body.reduce-motion #eyra-avatar
1051.1　样式 body #status-anchor
1052.1　样式 body #bottom-bar
1053.1　样式 body :is(#voice,.team-voice-text), body :is(#voice,.team-voice-text).fast-stream, body .eyra-text, body #live-body-history
1056.1　样式 body :is(:is(#voice,.team-voice-text),.eyra-text,#live-body-history) > p
1057.1　样式 body :is(:is(#voice,.team-voice-text),.eyra-text,#live-body-history) :is(li,blockquote,td,th) p
1058.1　样式 body :is(:is(#voice,.team-voice-text),.eyra-text,#live-body-history) > :first-child
1059.1　样式 body #presence-label
1060.1　样式 body #presence-caption
1061.1　样式 #terminal-label
1062.1　样式 #terminal-status
1063.1　样式 body .terminal-entry
1064.1　样式 body .terminal-entry:is([data-state="running"],[data-state="queued"])
1065.1　样式 body .terminal-entry:is([data-state="failed"],[data-state="cancelled"],[data-state="timed_out"],[data-state="interrupted"],[data-state="persistence_failed"])
1066.1　样式 body .terminal-entry :is(.transcript-summary,.transcript-state)
1067.1　样式 body .terminal-entry .transcript-state:empty
1068.1　条件或定义 @media (max-width: 560px)
1069.3　样式 #profile-settings .profile-identities
1070.3　样式 #profile-settings .profile-edit
1071.3　样式 #profile-settings .avatar-picker
1072.3　样式 #background-parameters
1073.3　样式 body #live-current
1075.1　条件或定义 @media (prefers-reduced-motion: reduce)
1076.1　样式 body .terminal-entry .transcript-detail, #eyra-avatar
1079.1　条件或定义 @keyframes startup-ripple-motion
1080.3　样式 0%
1081.3　样式 18%
1082.3　样式 78%
1083.3　样式 100%
```
