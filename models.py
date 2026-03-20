from typing import List, Literal

from pydantic import BaseModel


class Data(BaseModel):
    old: str
    new: str
    div: str


class Change(BaseModel):
    old: str
    new: str
    type: str  # green / yellow / red
    comment: str


class GPTResponse(BaseModel):
    comment: str
    links: str
    changes: List[Change]


class NewLpa(BaseModel):
    lpa: str


class Chat(BaseModel):
    mess: str


class Ans(BaseModel):
    ans: str


class DocReportRequest(BaseModel):
    doc: str


class DocReportDetail(BaseModel):
    part: str
    comment: str
    type: Literal["red", "yellow"]


class DocReportResponse(BaseModel):
    comment: str
    details: List[DocReportDetail]
