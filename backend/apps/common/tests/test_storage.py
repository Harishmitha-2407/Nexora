import pytest
from django.test import override_settings

from apps.common.storage import get_private_file_path


@pytest.mark.parametrize(
    "relative_path",
    [
        "../outside.txt",
        "../../etc/passwd",
        "../private_media_backup/secret.txt",
    ],
)
def test_private_file_path_rejects_path_traversal(tmp_path, relative_path):
    private_root = tmp_path / "private_media"
    private_root.mkdir()

    with override_settings(PRIVATE_MEDIA_ROOT=str(private_root)):
        with pytest.raises(ValueError):
            get_private_file_path(relative_path)


def test_private_file_path_accepts_valid_path(tmp_path):
    private_root = tmp_path / "private_media"
    private_root.mkdir()

    with override_settings(PRIVATE_MEDIA_ROOT=str(private_root)):
        result = get_private_file_path("resumes/candidate.pdf")

    assert result == private_root.resolve() / "resumes" / "candidate.pdf"