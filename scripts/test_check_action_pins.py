"""Tests for check-action-pins.py. Docs: docs/scripts/check-action-pins.md."""

import importlib.util
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("check_action_pins", HERE / "check-action-pins.py")
pins = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pins)

SHA = "3d3c42e5aac5ba805825da76410c181273ba90b1"


def _run(tmp_path, text, name="ci.yml"):
    (tmp_path / name).write_text(text)
    return pins.check([tmp_path])


@pytest.mark.parametrize(
    "line",
    [
        f"      - uses: actions/checkout@{SHA} # v7.0.1",
        f"#       - uses: actions/checkout@{SHA} # v7.0.1",
        f"    uses: example/repo/.github/workflows/reusable.yml@{SHA} # v1.2",
        "      - uses: ./.github/actions/local",
        "      - uses: docker://alpine@sha256:" + "a" * 64,
    ],
    ids=["pinned", "pinned-and-commented-out", "reusable-workflow", "local-action", "docker-digest"],
)
def test_a_pinned_reference_passes(tmp_path, line):
    assert _run(tmp_path, f"jobs:\n  x:\n    steps:\n{line}\n") == (1, [])


@pytest.mark.parametrize(
    "line,reason",
    [
        ("      - uses: actions/checkout@v7", "not pinned"),
        ("      - uses: actions/checkout@3d3c42e", "not pinned"),
        ("      - uses: actions/checkout@main", "not pinned"),
        ("#       - uses: actions/checkout@v7", "not pinned"),
        ("      - uses: docker://alpine:3.20", "not pinned"),
        (f"      - uses: actions/checkout@{SHA}", "no '# vX.Y' comment"),
    ],
    ids=["tag", "short-sha", "branch", "commented-out-tag", "docker-tag", "no-release-comment"],
)
def test_an_unpinned_reference_fails(tmp_path, line, reason):
    seen, failures = _run(tmp_path, f"jobs:\n  x:\n    steps:\n{line}\n")
    assert seen == 1
    assert len(failures) == 1 and reason in failures[0], failures


def test_every_file_under_the_directory_is_read(tmp_path):
    (tmp_path / "workflows").mkdir()
    (tmp_path / "workflows" / "a.yaml").write_text("      - uses: actions/setup-node@v7\n")
    (tmp_path / "b.yml").write_text(f"      - uses: actions/checkout@{SHA} # v7.0.1\n")
    (tmp_path / "notes.md").write_text("      - uses: actions/checkout@v7\n")
    seen, failures = pins.check([tmp_path])
    assert seen == 2
    assert len(failures) == 1 and "a.yaml" in failures[0]


def test_main_fails_when_nothing_was_read(tmp_path, capsys):
    assert pins.main(["check-action-pins.py", str(tmp_path)]) == 1
    assert "nothing was checked" in capsys.readouterr().err


def test_main_fails_and_lists_each_unpinned_reference(tmp_path, capsys):
    (tmp_path / "ci.yml").write_text(f"- uses: a/b@v1\n- uses: c/d@{SHA} # v2\n- uses: e/f@main\n")
    assert pins.main(["check-action-pins.py", str(tmp_path)]) == 1
    err = capsys.readouterr().err
    assert "a/b@v1" in err and "e/f@main" in err and "2 of 3" in err


def test_this_repository_s_workflows_are_pinned():
    seen, failures = pins.check([HERE.parent / ".github"])
    assert seen > 0
    assert failures == []
