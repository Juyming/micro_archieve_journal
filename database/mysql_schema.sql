-- 微成就手账 MySQL 初始化脚本
-- 适用场景：Django 后端 + MySQL 8.x
-- 导入方式示例：
-- mysql -u root -p < mysql_schema.sql

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `micro_achievement_ledger`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `micro_achievement_ledger`;

DROP TABLE IF EXISTS `report_snapshots`;
DROP TABLE IF EXISTS `user_achievements`;
DROP TABLE IF EXISTS `achievement_definitions`;
DROP TABLE IF EXISTS `diary_entries`;
DROP TABLE IF EXISTS `record_feedback`;
DROP TABLE IF EXISTS `record_events`;
DROP TABLE IF EXISTS `user_tasks`;
DROP TABLE IF EXISTS `task_templates`;
DROP TABLE IF EXISTS `evidence_templates`;
DROP TABLE IF EXISTS `task_levels`;
DROP TABLE IF EXISTS `user_profiles`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `wechat_openid` VARCHAR(64) NOT NULL COMMENT '微信 openid',
  `wechat_unionid` VARCHAR(64) DEFAULT NULL COMMENT '微信 unionid',
  `username` VARCHAR(64) DEFAULT NULL COMMENT '可选用户名',
  `nickname` VARCHAR(64) DEFAULT NULL COMMENT '微信昵称或系统昵称',
  `avatar_url` VARCHAR(255) DEFAULT NULL COMMENT '头像地址',
  `phone` VARCHAR(32) DEFAULT NULL COMMENT '手机号，可选',
  `status` ENUM('active', 'inactive', 'blocked') NOT NULL DEFAULT 'active' COMMENT '账号状态',
  `last_login_at` DATETIME(3) DEFAULT NULL COMMENT '最近登录时间',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_openid` (`wechat_openid`),
  UNIQUE KEY `uk_users_unionid` (`wechat_unionid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户基础表';

CREATE TABLE `user_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `tagline` VARCHAR(255) DEFAULT NULL COMMENT '个人签名',
  `focus_line` VARCHAR(255) DEFAULT NULL COMMENT '今日提醒语',
  `sync_enabled` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用自动同步',
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Shanghai' COMMENT '时区',
  `preferences_json` JSON DEFAULT NULL COMMENT '扩展偏好配置',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_profiles_user_id` (`user_id`),
  CONSTRAINT `fk_user_profiles_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户扩展资料';

CREATE TABLE `task_levels` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `code` VARCHAR(8) NOT NULL COMMENT '等级编码，如 L1-L4',
  `name` VARCHAR(64) NOT NULL COMMENT '等级名称',
  `base_score` DECIMAL(10,2) NOT NULL COMMENT '基础分',
  `tone` VARCHAR(32) DEFAULT NULL COMMENT '前端展示色调',
  `description` VARCHAR(255) DEFAULT NULL COMMENT '等级说明',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序值',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_task_levels_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='任务难度等级表';

CREATE TABLE `evidence_templates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `evidence_key` VARCHAR(64) NOT NULL COMMENT '依据键',
  `title` VARCHAR(128) DEFAULT NULL COMMENT '依据标题',
  `explain_text` TEXT NOT NULL COMMENT '依据解释',
  `reminder_text` TEXT DEFAULT NULL COMMENT '温和提醒',
  `source_name` VARCHAR(255) DEFAULT NULL COMMENT '依据来源名称',
  `source_url` VARCHAR(500) DEFAULT NULL COMMENT '依据来源地址',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_evidence_templates_key` (`evidence_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='依据型鼓励语模板表';

CREATE TABLE `task_templates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `template_code` VARCHAR(64) NOT NULL COMMENT '模板编码',
  `scope` ENUM('micro', 'goal') NOT NULL COMMENT '模板类型：微任务/目标记录',
  `title` VARCHAR(128) NOT NULL COMMENT '模板标题',
  `subtitle` VARCHAR(255) DEFAULT NULL COMMENT '模板副标题',
  `category` VARCHAR(64) DEFAULT NULL COMMENT '分类，如学习、运动、阅读',
  `level_id` BIGINT UNSIGNED NOT NULL COMMENT '难度等级ID',
  `unit` VARCHAR(32) NOT NULL COMMENT '单位',
  `target_value` DECIMAL(10,2) NOT NULL COMMENT '目标值',
  `suggested_target` DECIMAL(10,2) DEFAULT NULL COMMENT '建议目标值',
  `quick_mode` ENUM('increment', 'complete') NOT NULL DEFAULT 'increment' COMMENT '快捷打卡模式',
  `quick_step` DECIMAL(10,2) NOT NULL DEFAULT 1.00 COMMENT '快捷步进值',
  `evidence_template_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '依据模板ID',
  `icon` VARCHAR(32) DEFAULT NULL COMMENT '图标',
  `accent_color` VARCHAR(32) DEFAULT NULL COMMENT '主题色',
  `description` TEXT DEFAULT NULL COMMENT '模板详细说明',
  `is_default` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否默认模板',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序值',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_task_templates_code` (`template_code`),
  KEY `idx_task_templates_scope_active` (`scope`, `is_active`),
  KEY `idx_task_templates_level_id` (`level_id`),
  KEY `idx_task_templates_evidence_template_id` (`evidence_template_id`),
  CONSTRAINT `fk_task_templates_level_id` FOREIGN KEY (`level_id`) REFERENCES `task_levels` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_task_templates_evidence_template_id` FOREIGN KEY (`evidence_template_id`) REFERENCES `evidence_templates` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统任务模板库';

CREATE TABLE `user_tasks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `template_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '来源模板ID，可为空',
  `source_type` ENUM('default', 'library', 'custom') NOT NULL DEFAULT 'custom' COMMENT '任务来源',
  `scope` ENUM('micro', 'goal') NOT NULL COMMENT '任务类型',
  `title` VARCHAR(128) NOT NULL COMMENT '用户任务标题',
  `subtitle` VARCHAR(255) DEFAULT NULL COMMENT '用户任务副标题',
  `category` VARCHAR(64) DEFAULT NULL COMMENT '任务分类',
  `level_id` BIGINT UNSIGNED NOT NULL COMMENT '难度等级ID',
  `unit` VARCHAR(32) NOT NULL COMMENT '单位',
  `target_value` DECIMAL(10,2) NOT NULL COMMENT '目标值',
  `suggested_target` DECIMAL(10,2) DEFAULT NULL COMMENT '建议目标值',
  `quick_mode` ENUM('increment', 'complete') NOT NULL DEFAULT 'increment' COMMENT '快捷打卡模式',
  `quick_step` DECIMAL(10,2) NOT NULL DEFAULT 1.00 COMMENT '快捷步进值',
  `evidence_template_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '依据模板ID',
  `icon` VARCHAR(32) DEFAULT NULL COMMENT '图标',
  `accent_color` VARCHAR(32) DEFAULT NULL COMMENT '主题色',
  `show_on_home` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否展示在首页',
  `display_order` INT NOT NULL DEFAULT 0 COMMENT '排序值',
  `is_archived` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否归档',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_user_tasks_user_scope` (`user_id`, `scope`, `is_archived`),
  KEY `idx_user_tasks_template_id` (`template_id`),
  KEY `idx_user_tasks_level_id` (`level_id`),
  KEY `idx_user_tasks_evidence_template_id` (`evidence_template_id`),
  CONSTRAINT `fk_user_tasks_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_tasks_template_id` FOREIGN KEY (`template_id`) REFERENCES `task_templates` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_user_tasks_level_id` FOREIGN KEY (`level_id`) REFERENCES `task_levels` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_user_tasks_evidence_template_id` FOREIGN KEY (`evidence_template_id`) REFERENCES `evidence_templates` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户实际使用的任务表';

CREATE TABLE `record_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `user_task_id` BIGINT UNSIGNED NOT NULL COMMENT '用户任务ID',
  `event_date` DATE NOT NULL COMMENT '业务日期',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  `status` ENUM('done', 'partial', 'missed') NOT NULL COMMENT '完成状态',
  `completion_rate` DECIMAL(5,4) NOT NULL DEFAULT 0.0000 COMMENT '完成比例，0-1',
  `actual_value` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '实际完成值',
  `target_value` DECIMAL(10,2) NOT NULL COMMENT '记录时目标值快照',
  `unit` VARCHAR(32) NOT NULL COMMENT '记录时单位快照',
  `level_code` VARCHAR(8) NOT NULL COMMENT '记录时等级快照',
  `evidence_key` VARCHAR(64) DEFAULT NULL COMMENT '记录时依据键快照',
  `note` VARCHAR(500) DEFAULT NULL COMMENT '用户备注',
  `base_score` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '基础分',
  `streak_bonus` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '连续奖励',
  `recovery_bonus` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '回归奖励',
  `total_score` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '总得分',
  `streak_count` INT NOT NULL DEFAULT 0 COMMENT '连续天数',
  `is_recovery` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否中断后回归',
  `source_client` VARCHAR(64) DEFAULT NULL COMMENT '来源端，如 wx-miniapp',
  `sync_status` ENUM('pending', 'synced', 'failed') NOT NULL DEFAULT 'synced' COMMENT '同步状态',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_record_events_user_task_date` (`user_id`, `user_task_id`, `event_date`),
  KEY `idx_record_events_user_date` (`user_id`, `event_date`),
  KEY `idx_record_events_task_date` (`user_task_id`, `event_date`),
  KEY `idx_record_events_status` (`status`),
  CONSTRAINT `fk_record_events_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_record_events_user_task_id` FOREIGN KEY (`user_task_id`) REFERENCES `user_tasks` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='记录事件表，对应 Event + ScoreResult';

CREATE TABLE `record_feedback` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `record_event_id` BIGINT UNSIGNED NOT NULL COMMENT '记录事件ID',
  `feedback_title` VARCHAR(255) NOT NULL COMMENT '反馈标题',
  `feedback_body` TEXT NOT NULL COMMENT '反馈正文',
  `feedback_short` VARCHAR(500) DEFAULT NULL COMMENT '短反馈',
  `evidence_template_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '依据模板ID',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_record_feedback_event_id` (`record_event_id`),
  KEY `idx_record_feedback_evidence_template_id` (`evidence_template_id`),
  CONSTRAINT `fk_record_feedback_event_id` FOREIGN KEY (`record_event_id`) REFERENCES `record_events` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_record_feedback_evidence_template_id` FOREIGN KEY (`evidence_template_id`) REFERENCES `evidence_templates` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='记录反馈表，对应 Feedback';

CREATE TABLE `diary_entries` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `entry_date` DATE NOT NULL COMMENT '日记日期',
  `content` TEXT NOT NULL COMMENT '日记内容',
  `mood_tag` VARCHAR(64) DEFAULT NULL COMMENT '情绪标签，可选',
  `source_client` VARCHAR(64) DEFAULT NULL COMMENT '来源端',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_diary_entries_user_date` (`user_id`, `entry_date`),
  KEY `idx_diary_entries_user_date` (`user_id`, `entry_date`),
  CONSTRAINT `fk_diary_entries_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户日记表';

CREATE TABLE `achievement_definitions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `achievement_code` VARCHAR(64) NOT NULL COMMENT '成就编码',
  `title` VARCHAR(128) NOT NULL COMMENT '成就标题',
  `description` VARCHAR(255) NOT NULL COMMENT '成就描述',
  `icon` VARCHAR(32) DEFAULT NULL COMMENT '图标',
  `theme` VARCHAR(32) DEFAULT NULL COMMENT '主题色或主题名',
  `metric_type` ENUM('records', 'task_streak', 'task_count', 'score', 'recovery_count') NOT NULL COMMENT '判定指标类型',
  `target_value` DECIMAL(10,2) NOT NULL COMMENT '目标值',
  `task_template_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '关联模板ID，可为空',
  `scope` ENUM('global', 'micro', 'goal') NOT NULL DEFAULT 'global' COMMENT '适用范围',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序值',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_achievement_definitions_code` (`achievement_code`),
  KEY `idx_achievement_definitions_task_template_id` (`task_template_id`),
  CONSTRAINT `fk_achievement_definitions_task_template_id` FOREIGN KEY (`task_template_id`) REFERENCES `task_templates` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='成就定义表';

CREATE TABLE `user_achievements` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `achievement_definition_id` BIGINT UNSIGNED NOT NULL COMMENT '成就定义ID',
  `progress_value` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '当前进度',
  `progress_percent` DECIMAL(5,4) NOT NULL DEFAULT 0.0000 COMMENT '当前进度百分比',
  `is_unlocked` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已解锁',
  `unlocked_at` DATETIME(3) DEFAULT NULL COMMENT '解锁时间',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_achievements_user_definition` (`user_id`, `achievement_definition_id`),
  KEY `idx_user_achievements_unlocked` (`user_id`, `is_unlocked`),
  CONSTRAINT `fk_user_achievements_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_achievements_definition_id` FOREIGN KEY (`achievement_definition_id`) REFERENCES `achievement_definitions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户成就进度表';

CREATE TABLE `report_snapshots` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
  `period_type` ENUM('day', 'week', 'month', 'year') NOT NULL COMMENT '报告周期',
  `period_start` DATE NOT NULL COMMENT '周期开始日期',
  `period_end` DATE NOT NULL COMMENT '周期结束日期',
  `title` VARCHAR(255) NOT NULL COMMENT '报告标题',
  `summary_text` TEXT DEFAULT NULL COMMENT '报告摘要',
  `completed_count` INT NOT NULL DEFAULT 0 COMMENT '完成次数',
  `active_days` INT NOT NULL DEFAULT 0 COMMENT '活跃天数',
  `total_score` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '累计得分',
  `payload_json` JSON DEFAULT NULL COMMENT '报告明细快照',
  `generated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '生成时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_report_snapshots_user_period` (`user_id`, `period_type`, `period_start`, `period_end`),
  KEY `idx_report_snapshots_user_period_type` (`user_id`, `period_type`),
  CONSTRAINT `fk_report_snapshots_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='日报/周报/月报/年报快照表';

INSERT INTO `task_levels` (`code`, `name`, `base_score`, `tone`, `description`, `sort_order`) VALUES
('L1', '轻量激活', 5.00, 'mint', '1分钟内可完成，启动成本极低。', 1),
('L2', '日常保持', 10.00, 'sage', '需要一定坚持，但完成难度较低。', 2),
('L3', '进阶投入', 20.00, 'gold', '需要明确投入时间或精力。', 3),
('L4', '挑战突破', 35.00, 'orange', '完成成本较高，不要求每天完成。', 4);

INSERT INTO `evidence_templates` (`evidence_key`, `title`, `explain_text`, `reminder_text`, `source_name`) VALUES
('hydration', '饮水依据', '稳定补水通常比一次性大量饮水更容易坚持，也更温和。', '饮水需求会受体重、运动量、环境温度等因素影响，请结合自身情况调整。', '本地依据库'),
('reading', '阅读依据', '哪怕只有几分钟阅读，也是在把注意力慢慢带回内容本身。', '今天读得少一点也没关系，关键是让习惯继续发芽。', '本地依据库'),
('movement', '运动依据', '站起来活动一下，往往就能把久坐带来的迟钝感松开一点。', '动作不必复杂，能重新动起来就已经值得记录。', '本地依据库'),
('tidy', '整理依据', '整理一个小范围环境，常常能让下一步更容易开始。', '先收拾一小块就够了，不必一次做到很满。', '本地依据库'),
('joy', '愉悦依据', '把开心的小事写下来，会让那些容易被忽略的温柔时刻留下来。', '不需要写得很完整，能把感受接住就已经很好。', '本地依据库'),
('focus', '专注依据', '专注的价值不只在时长，也在于你愿意一次次回来。', '今天只有一点点专注时间，也同样是在往前走。', '本地依据库'),
('sleep', '睡眠依据', '更早一点休息，往往能给第二天留出更稳定的精力底盘。', '作息调整需要过程，今天有靠近目标就已经值得肯定。', '本地依据库'),
('study', '学习依据', '把投入量化下来，会让看不见的积累慢慢变成看得见的曲线。', '学习节奏可以慢慢调，先保持连续比一次冲太猛更重要。', '本地依据库'),
('custom', '通用依据', '把模糊的想法变成一次具体记录，本身就是很重要的一步。', '规则可以慢慢改，先让记录流动起来。', '本地依据库');

INSERT INTO `task_templates`
(`template_code`, `scope`, `title`, `subtitle`, `category`, `level_id`, `unit`, `target_value`, `suggested_target`, `quick_mode`, `quick_step`, `evidence_template_id`, `icon`, `accent_color`, `description`, `is_default`, `is_active`, `sort_order`)
SELECT 'water_daily', 'micro', '喝一杯水', '慢慢喝满今天的 3 杯水', '健康', tl.id, '杯', 3.00, 3.00, 'increment', 1.00, et.id, '💧', '#7ec8ff', '系统推荐的轻量饮水微任务。', 1, 1, 1
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L1' AND et.evidence_key = 'hydration'
UNION ALL
SELECT 'reading_5', 'micro', '阅读 5 分钟', '给自己留一小段安静', '阅读', tl.id, '分钟', 5.00, 5.00, 'complete', 5.00, et.id, '📖', '#ffc75b', '系统推荐的阅读微任务。', 1, 1, 2
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L2' AND et.evidence_key = 'reading'
UNION ALL
SELECT 'stretch_once', 'micro', '站起来活动 1 次', '活动一下，身体会先谢谢你', '健康', tl.id, '次', 1.00, 1.00, 'complete', 1.00, et.id, '🧍', '#9ed36a', '系统推荐的运动微任务。', 1, 1, 3
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L1' AND et.evidence_key = 'movement'
UNION ALL
SELECT 'goal_study', 'goal', '学习时长', '把投入也认真记录下来', '学习', tl.id, '分钟', 60.00, 60.00, 'increment', 15.00, et.id, '📚', '#97c466', '目标记录模板：学习时长。', 1, 1, 101
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L3' AND et.evidence_key = 'study'
UNION ALL
SELECT 'goal_workout', 'goal', '运动次数', '每动一次，身体都会记得', '运动', tl.id, '次', 3.00, 3.00, 'increment', 1.00, et.id, '🏃', '#8dc4ff', '目标记录模板：运动次数。', 1, 1, 102
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L2' AND et.evidence_key = 'movement'
UNION ALL
SELECT 'goal_reading_pages', 'goal', '阅读页数', '页数慢慢长出来，也很有成就感', '阅读', tl.id, '页', 20.00, 20.00, 'increment', 5.00, et.id, '📘', '#ffc75b', '目标记录模板：阅读页数。', 1, 1, 103
FROM task_levels tl, evidence_templates et
WHERE tl.code = 'L2' AND et.evidence_key = 'reading';

INSERT INTO `achievement_definitions`
(`achievement_code`, `title`, `description`, `icon`, `theme`, `metric_type`, `target_value`, `task_template_id`, `scope`, `is_active`, `sort_order`)
SELECT 'welcome', '微光初现', '完成第 1 条记录', '🌟', 'gold', 'records', 1.00, NULL, 'global', 1, 1
UNION ALL
SELECT 'hydration_week', '滋润自己一周', '连续 7 天完成饮水任务', '💧', 'blue', 'task_streak', 7.00, tt.id, 'micro', 1, 2
FROM task_templates tt WHERE tt.template_code = 'water_daily'
UNION ALL
SELECT 'morning_reader', '晨光阅读家', '阅读任务累计完成 5 次', '📖', 'gold', 'task_count', 5.00, tt.id, 'micro', 1, 3
FROM task_templates tt WHERE tt.template_code = 'reading_5'
UNION ALL
SELECT 'gentle_return', '温柔回归者', '完成 1 次中断后的重新开始', '🌱', 'sage', 'recovery_count', 1.00, NULL, 'global', 1, 4
UNION ALL
SELECT 'score_hundred', '稳稳发芽', '累计获得 100 分', '🏅', 'gold', 'score', 100.00, NULL, 'global', 1, 5;

SET FOREIGN_KEY_CHECKS = 1;
